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
import { Check, Database, Loader2, MessageSquare, Phone, Trash2, X } from 'lucide-react';
import { buildSampleTestJobs } from '../data/sampleJobs';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { TranslationDict } from '../i18n';
import { BLUEPRINT_LIMITS, JobApplication, JobPosting, JobStatus, UserRole } from '../types';
import { formatDateRangeLabel, formatWage, sanitizeText } from '../utils/dates';

interface ActivityViewProps {
  uid: string;
  displayName: string;
  defaultPhone: string;
  role: UserRole;
  myJobs: JobPosting[];
  myApplications: JobApplication[];
  incomingApplications: JobApplication[];
  t: TranslationDict;
  onOpenChatForApplication: (app: JobApplication) => void;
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
  t,
  onOpenChatForApplication,
  onGoToPost,
  onGoToBoard,
}: ActivityViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);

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

  const handleSeedTestJobs = async () => {
    setSeedMessage(null);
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

      let seeded = 0;
      let activeUsed = used;
      let hasLimitDoc = limitExists;

      for (const sample of toSeed) {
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
          city: sample.city,
          area: sample.area,
          lat: sample.lat,
          lng: sample.lng,
          geohash: sample.geohash,
          locationLabel: sample.locationLabel,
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

  return (
    <div className="space-y-10">
      {showShopperSection && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-slate-900">{t.myPostedJobs}</h2>
            <div className="flex flex-wrap items-center gap-2">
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
              <button
                type="button"
                onClick={onGoToPost}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap"
              >
                {t.navPostWork}
              </button>
            </div>
          </div>

          {seedMessage && (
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
                                  : 'text-slate-600'
                            }`}
                          >
                            {job.status === 'open'
                              ? t.statusOpen
                              : job.status === 'filled'
                                ? t.recruitmentClosedBadge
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

                    {job.status !== 'closed' && (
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
                          onClick={() => handleUpdateJobStatus(job.id, 'closed')}
                          className="min-h-[44px] px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                        >
                          {t.closePermanentlyBtn}
                        </button>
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
                                <span className="text-xs font-semibold text-slate-600">
                                  {app.status === 'accepted'
                                    ? t.acceptedBadge
                                    : app.status === 'declined'
                                      ? t.declinedBadge
                                      : t.appliedBadge}
                                </span>
                              </div>
                              {app.workerNote && (
                                <p className="text-xs text-slate-600">{app.workerNote}</p>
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
                                {app.status === 'pending' && (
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
              {myApplications.map((app) => (
                <div
                  key={app.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-xs text-slate-500 flex items-center gap-2">
                      <span>{app.employerName}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          app.status === 'accepted'
                            ? 'text-emerald-700'
                            : app.status === 'declined'
                              ? 'text-slate-500'
                              : 'text-amber-700'
                        }`}
                      >
                        {app.status === 'accepted'
                          ? t.acceptedBadge
                          : app.status === 'declined'
                            ? t.declinedBadge
                            : t.appliedBadge}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">{app.jobTitle}</h3>
                    {app.workerNote && (
                      <p className="text-xs text-slate-600 mt-1">{app.workerNote}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenChatForApplication(app)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>{t.chatNow}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
