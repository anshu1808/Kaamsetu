import { useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Archive,
  Ban,
  Check,
  CheckCircle2,
  Database,
  Flag,
  Loader2,
  MapPin,
  MessageSquare,
  Phone,
  RotateCcw,
  ShieldAlert,
  Star,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { buildSampleTestJobs } from '../data/sampleJobs';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { TranslationDict } from '../i18n';
import { cancelJobAtomically, PartialCancellationError, withdrawApplicationAtomically } from '../services/cancellation';
import { summarizeRatingsForList } from '../services/trustSafety';
import {
  ArchivedJob,
  BlockedJob,
  BlockedUser,
  BLUEPRINT_LIMITS,
  JobApplication,
  JobPosting,
  JobStatus,
  UserRole,
  WorkRating,
} from '../types';
import { formatDateRangeLabel, formatWage, hasWorkDatePassed, sanitizeText } from '../utils/dates';
import { encodeGeohash } from '../utils/geo';
import { RatingTarget } from './RatingModal';
import { ReportTarget } from './ReportBlockModal';

export interface AcceptedJobRatingMeta {
  status: JobStatus;
  workDate: string;
  endDate?: string;
  numberOfDays?: number;
}

interface ActivityViewProps {
  uid: string;
  displayName: string;
  defaultPhone: string;
  role: UserRole;
  myJobs: JobPosting[];
  myApplications: JobApplication[];
  incomingApplications: JobApplication[];
  archivedJobs?: ArchivedJob[];
  acceptedJobMetaMap?: Record<string, AcceptedJobRatingMeta>;
  ratingsByMe?: WorkRating[];
  ratingsForMe?: WorkRating[];
  blockedUsers?: BlockedUser[];
  blockedJobs?: BlockedJob[];
  t: TranslationDict;
  liveGpsCoords?: { lat: number; lng: number } | null;
  liveGpsCity?: string | null;
  liveGpsArea?: string | null;
  liveGpsLabel?: string | null;
  onRequestLiveLocation?: () => void;
  onOpenChatForApplication: (app: JobApplication) => void;
  onFindSimilarJobs: (app: JobApplication) => void;
  onRateParticipant?: (target: RatingTarget) => void;
  onReportUser?: (target: ReportTarget) => void;
  onUnblockUser?: (blockedUid: string) => void;
  onUnblockJob?: (jobId: string) => void;
  onRestoreArchivedJob?: (jobId: string) => void;
  onClearArchivedJobs?: () => void;
  onGoToPost: () => void;
  onGoToBoard: () => void;
}

export function ActivityView({
  uid,
  displayName,
  defaultPhone,
  role,
  myJobs,
  myApplications,
  incomingApplications,
  archivedJobs = [],
  acceptedJobMetaMap = {},
  ratingsByMe = [],
  ratingsForMe = [],
  blockedUsers = [],
  blockedJobs = [],
  t,
  liveGpsCoords,
  liveGpsCity,
  liveGpsArea,
  liveGpsLabel,
  onRequestLiveLocation,
  onOpenChatForApplication,
  onFindSimilarJobs,
  onRateParticipant,
  onReportUser,
  onUnblockUser,
  onUnblockJob,
  onRestoreArchivedJob,
  onClearArchivedJobs,
  onGoToPost,
  onGoToBoard,
}: ActivityViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);
  const [confirmCancelJobId, setConfirmCancelJobId] = useState<string | null>(null);
  const [cancelJobReason, setCancelJobReason] = useState('');
  const [cancelJobErrorById, setCancelJobErrorById] = useState<Record<string, string>>({});
  const [confirmWithdrawAppId, setConfirmWithdrawAppId] = useState<string | null>(null);
  const [withdrawReason, setWithdrawReason] = useState('');

  const handleUpdateJobStatus = async (jobId: string, nextStatus: JobStatus) => {
    setBusyId(jobId);
    const path = `jobs/${jobId}`;
    try {
      await updateDoc(doc(db, 'jobs', jobId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmCancelJob = async (job: JobPosting) => {
    setBusyId(job.id);
    setCancelJobErrorById((prev) => {
      const next = { ...prev };
      delete next[job.id];
      return next;
    });
    const path = `jobs/${job.id}`;
    try {
      await cancelJobAtomically({
        job,
        uid,
        displayName,
        reason: cancelJobReason || job.cancelReason || '',
        knownApplications: incomingApplications,
      });
      setConfirmCancelJobId(null);
      setCancelJobReason('');
    } catch (err) {
      if (err instanceof PartialCancellationError && err.jobCancelled) {
        setConfirmCancelJobId(null);
        setCancelJobReason('');
        setCancelJobErrorById((prev) => ({
          ...prev,
          [job.id]: `${t.partialCancelRetryMsg} (${err.completedApps}/${err.totalApps})`,
        }));
      } else {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    setBusyId(jobId);
    const path = `jobs/${jobId}`;
    try {
      await deleteDoc(doc(db, 'jobs', jobId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateApplicationStatus = async (
    appId: string,
    status: 'accepted' | 'declined'
  ) => {
    setBusyId(appId);
    const path = `applications/${appId}`;
    try {
      await updateDoc(doc(db, 'applications', appId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmWithdrawApplication = async (app: JobApplication) => {
    setBusyId(app.id);
    const path = `applications/${app.id}`;
    try {
      await withdrawApplicationAtomically({
        app,
        uid,
        displayName,
        reason: withdrawReason,
      });
      setConfirmWithdrawAppId(null);
      setWithdrawReason('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setBusyId(null);
    }
  };

  const handleSeedTestJobs = async () => {
    if (!import.meta.env.DEV) return;
    setSeedMessage(null);
    if (!liveGpsCoords) {
      setSeedMessage(t.liveLocationPostRequiredErr);
      onRequestLiveLocation?.();
      return;
    }

    setSeeding(true);
    try {
      const limitRef = doc(db, 'users', uid, 'rateLimits', 'jobPosts');
      const limitSnap = await getDoc(limitRef);
      let limitExists = limitSnap.exists();
      let currentCount = 0;
      let windowActive = false;

      if (limitExists) {
        const data = limitSnap.data() as { windowStart?: { toMillis?: () => number }; count?: number };
        currentCount = Number(data.count) || 0;
        const startMs = typeof data.windowStart?.toMillis === 'function' ? data.windowStart.toMillis() : 0;
        windowActive = startMs > 0 && Date.now() - startMs < 24 * 60 * 60 * 1000 + 60_000;
      }

      const used = windowActive ? currentCount : 0;
      const remaining = Math.max(0, BLUEPRINT_LIMITS.DAILY_JOB_LIMIT - used);
      if (remaining === 0) {
        setSeedMessage(t.dailyJobLimitReached);
        setSeeding(false);
        return;
      }

      const toSeed = buildSampleTestJobs().slice(0, Math.min(4, remaining));
      const cleanEmployer = sanitizeText(displayName || 'Test Shopkeeper', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
      const cleanPhone = sanitizeText(defaultPhone || '+919876543210', BLUEPRINT_LIMITS.PHONE_MAX);
      const localCity = sanitizeText(liveGpsCity || 'Local City', BLUEPRINT_LIMITS.CITY_MAX);
      const localArea = sanitizeText(liveGpsArea || 'Main Market', BLUEPRINT_LIMITS.AREA_MAX);
      const localLabel = sanitizeText(
        liveGpsLabel || `${localArea}, ${localCity}`,
        BLUEPRINT_LIMITS.LOCATION_LABEL_MAX
      );
      const offsets = [
        { dLat: 0.004, dLng: 0.003 },
        { dLat: -0.005, dLng: 0.004 },
        { dLat: 0.006, dLng: -0.004 },
        { dLat: -0.003, dLng: -0.006 },
      ];

      let seeded = 0;
      let activeUsed = used;
      let hasLimitDoc = limitExists;

      for (let idx = 0; idx < toSeed.length; idx += 1) {
        const sample = toSeed[idx];
        const offset = offsets[idx % offsets.length];
        const jobLat = Number((liveGpsCoords.lat + offset.dLat).toFixed(6));
        const jobLng = Number((liveGpsCoords.lng + offset.dLng).toFixed(6));
        const jobGeohash = encodeGeohash(jobLat, jobLng);
        const jobRef = doc(collection(db, 'jobs'));
        const batch = writeBatch(db);
        batch.set(jobRef, {
          employerId: uid,
          employerName: cleanEmployer,
          shopName: sample.shopName,
          title: sample.title,
          description: sample.description,
          category: sample.category,
          wageAmount: sample.wageAmount,
          wageType: sample.wageType,
          scheduleType: sample.scheduleType,
          workDate: sample.workDate,
          shiftHours: sample.shiftHours,
          city: localCity,
          area: localArea,
          lat: jobLat,
          lng: jobLng,
          geohash: jobGeohash,
          locationLabel: localLabel,
          workersNeeded: sample.workersNeeded,
          showPhone: cleanPhone.length >= 7,
          contactPhone: '',
          status: 'open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        if (cleanPhone.length >= 7) {
          batch.set(doc(db, 'jobs', jobRef.id, 'contact', 'info'), {
            jobId: jobRef.id,
            employerId: uid,
            contactPhone: cleanPhone,
            updatedAt: serverTimestamp(),
          });
        }

        const nextCount = activeUsed + 1;
        if (!hasLimitDoc) {
          batch.set(limitRef, {
            uid,
            windowStart: serverTimestamp(),
            count: 1,
            updatedAt: serverTimestamp(),
          });
          hasLimitDoc = true;
        } else if (activeUsed === 0) {
          batch.update(limitRef, {
            windowStart: serverTimestamp(),
            count: 1,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.update(limitRef, {
            count: nextCount,
            updatedAt: serverTimestamp(),
          });
        }

        await batch.commit();
        activeUsed = nextCount;
        seeded += 1;
      }

      setSeedMessage(`${seeded} test jobs saved to database!`);
    } catch (err: unknown) {
      setSeedMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setSeeding(false);
    }
  };

  const showShopperSection = role === 'shopper';
  const showWorkerSection = role === 'worker';
  const myRatingSummary = summarizeRatingsForList(ratingsForMe);

  return (
    <div className="space-y-10">
      {showShopperSection && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-slate-900">{t.myPostedJobs}</h2>
            <div className="flex flex-wrap items-center gap-2">
              {import.meta.env.DEV && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleSeedTestJobs}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 disabled:opacity-50 rounded-lg whitespace-nowrap"
                >
                  {seeding ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <Database className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{t.seedRealTestJobsBtn}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onGoToPost}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap"
              >
                {t.navPostWork}
              </button>
            </div>
          </div>

          {import.meta.env.DEV && seedMessage && (
            <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-xs font-medium text-teal-900">
              {seedMessage}
            </div>
          )}

          {myJobs.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
              <p className="text-sm text-slate-600">{t.postJobSubtitle}</p>
              <button
                type="button"
                onClick={onGoToPost}
                className="mt-4 min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                {t.navPostWork}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {myJobs.map((job) => {
                const appsForJob = incomingApplications.filter((a) => a.jobId === job.id);
                return (
                  <div
                    key={job.id}
                    className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                          <span
                            className={`font-semibold ${
                              job.status === 'open'
                                ? 'text-teal-700'
                                : job.status === 'filled'
                                  ? 'text-amber-700'
                                  : job.status === 'cancelled' || job.status === 'hidden'
                                    ? 'text-red-700'
                                    : 'text-slate-600'
                            }`}
                          >
                            {job.status === 'open'
                              ? t.statusOpen
                              : job.status === 'filled'
                                ? t.recruitmentClosedBadge
                                : job.status === 'cancelled'
                                  ? t.statusCancelled
                                  : job.status === 'hidden'
                                    ? t.statusHidden
                                    : t.statusClosed}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">
                            {formatDateRangeLabel(job.workDate, job.endDate, job.numberOfDays)}
                            {job.numberOfDays && job.numberOfDays > 1
                              ? ` (${job.numberOfDays} ${t.daysCountSuffix})`
                              : ''}
                          </span>
                        </div>
                        <h3 className="mt-1 text-lg font-bold text-slate-900">{job.title}</h3>
                        <p className="text-sm text-slate-700 font-mono-num mt-0.5">
                          {formatWage(job.wageAmount)} · {t.wageTypes[job.wageType]}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={busyId === job.id}
                        onClick={() => handleDeleteJob(job.id)}
                        aria-label={t.deleteJobBtn}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {job.status === 'cancelled' && (
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 space-y-2">
                        <div className="space-y-0.5">
                          <div className="font-semibold">{t.cancelledByEmployerLabel}</div>
                          {job.cancelReason && <p className="text-red-800">{job.cancelReason}</p>}
                        </div>
                        {(cancelJobErrorById[job.id] ||
                          appsForJob.some(
                            (a) => a.status === 'pending' || a.status === 'accepted'
                          )) && (
                          <div className="pt-2 border-t border-red-200 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-red-900 font-medium">
                              {cancelJobErrorById[job.id] || t.partialCancelRetryMsg}
                            </span>
                            <button
                              type="button"
                              disabled={busyId === job.id}
                              onClick={() => handleConfirmCancelJob(job)}
                              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg"
                            >
                              {busyId === job.id && (
                                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                              )}
                              <span>{t.retryCancelBtn}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {(job.status === 'open' || job.status === 'filled') && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap gap-2">
                          {job.status === 'open' ? (
                            <button
                              type="button"
                              disabled={busyId === job.id}
                              onClick={() => handleUpdateJobStatus(job.id, 'filled')}
                              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg transition-colors"
                            >
                              <Check className="w-3.5 h-3.5 shrink-0" />
                              <span>{t.closeRecruitmentBtn}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyId === job.id}
                              onClick={() => handleUpdateJobStatus(job.id, 'open')}
                              className="min-h-[44px] px-3.5 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors"
                            >
                              {t.reopenRecruitmentBtn}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === job.id}
                            onClick={() => {
                              setConfirmCancelJobId(job.id);
                              setCancelJobReason('');
                            }}
                            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors"
                          >
                            <Ban className="w-3.5 h-3.5 shrink-0" />
                            <span>{t.cancelJobBtn}</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === job.id}
                            onClick={() => handleUpdateJobStatus(job.id, 'closed')}
                            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{t.markWorkCompletedBtn}</span>
                          </button>
                        </div>

                        {confirmCancelJobId === job.id && (
                          <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl space-y-2.5">
                            <p className="text-xs font-bold text-red-900">
                              {t.confirmCancelJobTitle}
                            </p>
                            <label className="block">
                              <span className="text-[11px] font-medium text-red-900">
                                {t.cancelReasonField}
                              </span>
                              <input
                                type="text"
                                maxLength={BLUEPRINT_LIMITS.CANCEL_REASON_MAX}
                                value={cancelJobReason}
                                onChange={(e) => setCancelJobReason(e.target.value)}
                                placeholder={t.cancelReasonPlaceholder}
                                className="mt-1 w-full px-3 py-2 text-xs bg-white border border-red-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                              />
                            </label>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={busyId === job.id}
                                onClick={() => handleConfirmCancelJob(job)}
                                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg"
                              >
                                <Ban className="w-3.5 h-3.5 shrink-0" />
                                <span>{t.confirmCancelJobBtn}</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyId === job.id}
                                onClick={() => {
                                  setConfirmCancelJobId(null);
                                  setCancelJobReason('');
                                }}
                                className="min-h-[44px] px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg"
                              >
                                {t.keepJobBtn}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Incoming Applicants for this job */}
                    <div className="pt-4 border-t border-slate-100 space-y-3">
                      <div className="text-xs font-semibold text-slate-700">
                        {t.incomingApplicants} ({appsForJob.length})
                      </div>
                      {appsForJob.length === 0 ? (
                        <p className="text-xs text-slate-500">No applications yet.</p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {appsForJob.map((app) => (
                            <div key={app.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <div className="text-sm font-semibold text-slate-900">
                                    {app.workerName}
                                  </div>
                                  {app.workerPhone && (
                                    <a
                                      href={`tel:${app.workerPhone.replace(/\s+/g, '')}`}
                                      className="inline-flex items-center gap-1 text-xs font-mono-num text-teal-700 hover:underline mt-0.5"
                                    >
                                      <Phone className="w-3 h-3" />
                                      <span>{app.workerPhone}</span>
                                    </a>
                                  )}
                                </div>
                                <span
                                  className={`text-xs font-semibold ${
                                    app.status === 'accepted'
                                      ? 'text-emerald-700'
                                      : app.status === 'withdrawn' || app.status === 'cancelled_by_employer'
                                        ? 'text-red-700'
                                        : 'text-slate-600'
                                  }`}
                                >
                                  {app.status === 'accepted'
                                    ? t.acceptedBadge
                                    : app.status === 'declined'
                                      ? t.declinedBadge
                                      : app.status === 'withdrawn'
                                        ? t.withdrawnBadge
                                        : app.status === 'cancelled_by_employer'
                                          ? t.cancelledByEmployerBadge
                                          : t.appliedBadge}
                                </span>
                              </div>
                              {app.workerNote && (
                                <p className="text-xs text-slate-600">{app.workerNote}</p>
                              )}
                              {app.status === 'withdrawn' && app.cancelReason && (
                                <p className="text-xs text-red-700">
                                  {t.cancelledByWorkerLabel}: {app.cancelReason}
                                </p>
                              )}
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => onOpenChatForApplication(app)}
                                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                  <span>{t.chatNow}</span>
                                </button>
                                {app.status === 'pending' &&
                                  (job.status === 'open' || job.status === 'filled') && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={busyId === app.id}
                                        onClick={() =>
                                          handleUpdateApplicationStatus(app.id, 'accepted')
                                        }
                                        className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                        <span>{t.acceptBtn}</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busyId === app.id}
                                        onClick={() =>
                                          handleUpdateApplicationStatus(app.id, 'declined')
                                        }
                                        className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                        <span>{t.declineBtn}</span>
                                      </button>
                                    </>
                                  )}
                                {app.status === 'pending' &&
                                  job.status !== 'open' &&
                                  job.status !== 'filled' && (
                                    <span className="text-[11px] font-medium text-slate-500">
                                      {t.jobNotOpenForDecision}
                                    </span>
                                  )}
                                {app.status === 'accepted' &&
                                  job.status === 'closed' && (() => {
                                    const workDatePassed = hasWorkDatePassed(
                                      job.workDate,
                                      job.endDate,
                                      job.numberOfDays
                                    );
                                    if (!workDatePassed) {
                                      return (
                                        <span className="text-[11px] font-medium text-slate-500">
                                          {t.ratingAfterWorkDateNote}
                                        </span>
                                      );
                                    }
                                    const existingRating = ratingsByMe.find(
                                      (r) => r.jobId === job.id && r.rateeId === app.workerId
                                    );
                                    if (existingRating) {
                                      return (
                                        <span className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg">
                                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500 shrink-0" />
                                          <span>
                                            {t.ratingSubmittedBadge} · {existingRating.stars} ★
                                          </span>
                                        </span>
                                      );
                                    }
                                    if (!onRateParticipant) return null;
                                    return (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onRateParticipant({
                                            jobId: job.id,
                                            jobTitle: job.title,
                                            applicationId: app.id,
                                            rateeId: app.workerId,
                                            rateeName: app.workerName,
                                            rateeRole: 'worker',
                                          })
                                        }
                                        className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg"
                                      >
                                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-600 shrink-0" />
                                        <span>{t.rateWorkerBtn}</span>
                                      </button>
                                    );
                                  })()}
                                {onReportUser && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onReportUser({
                                        targetType: 'user',
                                        targetId: app.workerId,
                                        targetJobId: job.id,
                                        jobTitle: job.title,
                                        reportedUserId: app.workerId,
                                        reportedUserName: app.workerName,
                                      })
                                    }
                                    className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg"
                                  >
                                    <Flag className="w-3.5 h-3.5 shrink-0" />
                                    <span>{t.reportBtn}</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {showWorkerSection && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl font-bold text-slate-900">{t.myApplications}</h2>
            <button
              type="button"
              onClick={onGoToBoard}
              className="min-h-[44px] px-4 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg whitespace-nowrap"
            >
              {t.navWorkBoard}
            </button>
          </div>

          {myApplications.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
              <p className="text-sm text-slate-600">{t.noJobsSub}</p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {myApplications.map((app) => {
                const canWithdraw =
                  app.status === 'pending' || app.status === 'accepted';
                return (
                  <div key={app.id} className="p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                          <span>{app.employerName}</span>
                          <span aria-hidden="true">·</span>
                          {app.status === 'cancelled_by_employer' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-red-100 text-red-800 border border-red-200 font-semibold">
                              <Ban className="w-3 h-3 shrink-0" />
                              <span>{t.cancelledByEmployerBadge}</span>
                            </span>
                          ) : (
                            <span
                              className={`font-semibold ${
                                app.status === 'accepted'
                                  ? 'text-emerald-700'
                                  : app.status === 'declined'
                                    ? 'text-slate-500'
                                    : app.status === 'withdrawn'
                                      ? 'text-red-700'
                                      : 'text-amber-700'
                              }`}
                            >
                              {app.status === 'accepted'
                                ? t.acceptedBadge
                                : app.status === 'declined'
                                  ? t.declinedBadge
                                  : app.status === 'withdrawn'
                                    ? t.withdrawnBadge
                                    : t.appliedBadge}
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-slate-900">
                          {app.jobTitle}
                        </h3>
                        {app.workerNote && (
                          <p className="text-xs text-slate-600">{app.workerNote}</p>
                        )}
                        {app.status === 'withdrawn' && (
                          <p className="text-xs text-red-700">
                            {t.cancelledByWorkerLabel}
                            {app.cancelReason ? `: ${app.cancelReason}` : ''}
                          </p>
                        )}
                        {app.status === 'cancelled_by_employer' && app.cancelReason && (
                          <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900">
                            <span className="font-semibold">{t.cancelReasonField}:</span>{' '}
                            {app.cancelReason}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenChatForApplication(app)}
                          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
                        >
                          <MessageSquare className="w-4 h-4" />
                          <span>{t.chatNow}</span>
                        </button>

                        {app.status === 'cancelled_by_employer' && (
                          <button
                            type="button"
                            onClick={() => onFindSimilarJobs(app)}
                            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0"
                          >
                            <MapPin className="w-4 h-4 shrink-0" />
                            <span>{t.findSimilarNearbyBtn}</span>
                          </button>
                        )}

                        {app.status === 'accepted' &&
                          acceptedJobMetaMap[app.jobId]?.status === 'closed' && (() => {
                            const meta = acceptedJobMetaMap[app.jobId];
                            const workDatePassed = meta
                              ? hasWorkDatePassed(meta.workDate, meta.endDate, meta.numberOfDays)
                              : false;
                            if (!workDatePassed) {
                              return (
                                <span className="text-[11px] font-medium text-slate-500">
                                  {t.ratingAfterWorkDateNote}
                                </span>
                              );
                            }
                            const existingRating = ratingsByMe.find(
                              (r) => r.jobId === app.jobId && r.rateeId === app.employerId
                            );
                            if (existingRating) {
                              return (
                                <span className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg whitespace-nowrap shrink-0">
                                  <Star className="w-4 h-4 fill-amber-400 text-amber-500 shrink-0" />
                                  <span>
                                    {t.ratingSubmittedBadge} · {existingRating.stars} ★
                                  </span>
                                </span>
                              );
                            }
                            if (!onRateParticipant) return null;
                            return (
                              <button
                                type="button"
                                onClick={() =>
                                  onRateParticipant({
                                    jobId: app.jobId,
                                    jobTitle: app.jobTitle,
                                    applicationId: app.id,
                                    rateeId: app.employerId,
                                    rateeName: app.employerName,
                                    rateeRole: 'shopper',
                                  })
                                }
                                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg whitespace-nowrap shrink-0"
                              >
                                <Star className="w-4 h-4 fill-amber-400 text-amber-600 shrink-0" />
                                <span>{t.rateShopkeeperBtn}</span>
                              </button>
                            );
                          })()}

                        {canWithdraw && (
                          <button
                            type="button"
                            disabled={busyId === app.id}
                            onClick={() => {
                              setConfirmWithdrawAppId(app.id);
                              setWithdrawReason('');
                            }}
                            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg whitespace-nowrap shrink-0"
                          >
                            <Undo2 className="w-4 h-4 shrink-0" />
                            <span>{t.withdrawBtn}</span>
                          </button>
                        )}

                        {onReportUser && (
                          <button
                            type="button"
                            onClick={() =>
                              onReportUser({
                                targetType: 'user',
                                targetId: app.employerId,
                                targetJobId: app.jobId,
                                jobTitle: app.jobTitle,
                                shopName: app.employerName,
                                reportedUserId: app.employerId,
                                reportedUserName: app.employerName,
                              })
                            }
                            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg whitespace-nowrap shrink-0"
                          >
                            <Flag className="w-4 h-4 shrink-0" />
                            <span>{t.reportBtn}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {confirmWithdrawAppId === app.id && (
                      <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl space-y-2.5">
                        <p className="text-xs font-bold text-red-900">
                          {t.confirmWithdrawTitle}
                        </p>
                        <label className="block">
                          <span className="text-[11px] font-medium text-red-900">
                            {t.cancelReasonField}
                          </span>
                          <input
                            type="text"
                            maxLength={BLUEPRINT_LIMITS.CANCEL_REASON_MAX}
                            value={withdrawReason}
                            onChange={(e) => setWithdrawReason(e.target.value)}
                            placeholder={t.cancelReasonPlaceholder}
                            className="mt-1 w-full px-3 py-2 text-xs bg-white border border-red-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                          />
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === app.id}
                            onClick={() => handleConfirmWithdrawApplication(app)}
                            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg"
                          >
                            <Undo2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{t.confirmWithdrawBtn}</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === app.id}
                            onClick={() => {
                              setConfirmWithdrawAppId(null);
                              setWithdrawReason('');
                            }}
                            className="min-h-[44px] px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg"
                          >
                            {t.keepApplicationBtn}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Archived Work Section */}
          <div className="pt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Archive className="w-5 h-5 text-slate-700 shrink-0" />
                <h2 className="text-xl font-bold text-slate-900">
                  {t.archivedJobsTitle} ({archivedJobs.length})
                </h2>
              </div>
              {archivedJobs.length > 0 && onClearArchivedJobs && (
                <button
                  type="button"
                  onClick={onClearArchivedJobs}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.clearArchiveBtn}</span>
                </button>
              )}
            </div>

            {archivedJobs.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center">
                <p className="text-sm text-slate-600">{t.archivedJobsEmpty}</p>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                {archivedJobs.map((item) => (
                  <div
                    key={item.jobId}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-teal-800">
                          {t.categories[item.category]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">{item.workDate}</span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 truncate">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {item.shopName} ·{' '}
                        <span className="font-mono-num font-semibold text-slate-800">
                          {formatWage(item.wageAmount)} {t.wageTypes[item.wageType]}
                        </span>{' '}
                        · {item.locationLabel || `${item.area}, ${item.city}`}
                      </p>
                    </div>
                    {onRestoreArchivedJob && (
                      <button
                        type="button"
                        onClick={() => onRestoreArchivedJob(item.jobId)}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.restoreJobBtn}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Trust, Ratings & Blocked List (Shared across Worker & Shopper modes) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Star className="w-5 h-5 fill-amber-400 text-amber-500 shrink-0" />
              <h2 className="text-lg font-bold text-slate-900">{t.myRatingsTitle}</h2>
            </div>
            {myRatingSummary && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-950 font-mono-num">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500 shrink-0" />
                <span>{myRatingSummary.average.toFixed(1)}</span>
                <span className="text-amber-800 font-sans">
                  ({myRatingSummary.count} {t.ratingCountLabel})
                </span>
              </div>
            )}
          </div>

          {!myRatingSummary ? (
            <p className="text-sm text-slate-600">{t.noRatingsYet}</p>
          ) : (
            <div className="space-y-3">
              {myRatingSummary.topTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {myRatingSummary.topTags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 rounded-md bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-900"
                    >
                      {t.ratingTags[tag]}
                    </span>
                  ))}
                </div>
              )}
              <div className="divide-y divide-slate-100">
                {ratingsForMe.slice(0, 5).map((r) => (
                  <div key={r.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 truncate">
                        {r.jobTitle}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-num font-bold text-amber-700 shrink-0">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        <span>{r.stars}</span>
                      </span>
                    </div>
                    {r.tags && r.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {r.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 rounded bg-slate-100 text-[11px] font-medium text-slate-700"
                          >
                            {t.ratingTags[tag]}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-slate-700 shrink-0" />
            <h2 className="text-lg font-bold text-slate-900">{t.blockedListTitle}</h2>
          </div>

          {blockedUsers.length === 0 && blockedJobs.length === 0 ? (
            <p className="text-sm text-slate-600">{t.blockedListEmpty}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {blockedUsers.map((bu) => (
                <div
                  key={`user-${bu.blockedUid}`}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {bu.blockedName}
                    </div>
                    {bu.reason && (
                      <div className="text-xs text-slate-500 truncate">{bu.reason}</div>
                    )}
                  </div>
                  {onUnblockUser && (
                    <button
                      type="button"
                      onClick={() => onUnblockUser(bu.blockedUid)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.unblockBtn}</span>
                    </button>
                  )}
                </div>
              ))}
              {blockedJobs.map((bj) => (
                <div
                  key={`job-${bj.jobId}`}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {bj.jobTitle}
                    </div>
                    <div className="text-xs text-slate-500 truncate">{bj.shopName}</div>
                  </div>
                  {onUnblockJob && (
                    <button
                      type="button"
                      onClick={() => onUnblockJob(bj.jobId)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.unhideJobBtn}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
