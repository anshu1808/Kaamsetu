import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import {
  Archive,
  Bookmark,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Flag,
  Loader2,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  Search,
  Star,
  Undo2,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { TranslationDict } from '../i18n';
import { withdrawApplicationAtomically } from '../services/cancellation';
import {
  BLUEPRINT_LIMITS,
  EmployerRatingSummary,
  JobApplication,
  JobContactInfo,
  JobPosting,
  LanguageCode,
} from '../types';
import { buildGoogleCalendarUrl, formatDateRangeLabel, formatWage } from '../utils/dates';
import { formatDistanceKm } from '../utils/geo';
import { speakTextAloud, stopSpeechPlayback } from '../utils/speechPlayer';
import { GatedJobAction } from './JobCard';
import { NeverPayBanner } from './NeverPayBanner';
import { StaySafeCard } from './StaySafeCard';

interface JobDetailsModalProps {
  job: JobPosting | null;
  distanceKm?: number | null;
  employerRating?: EmployerRatingSummary | null;
  currentUid: string | null;
  currentDisplayName?: string;
  language?: LanguageCode;
  application?: JobApplication;
  isSaved?: boolean;
  autoRevealPhone?: boolean;
  t: TranslationDict;
  onClose: () => void;
  onApply: (job: JobPosting) => void;
  onChat: (job: JobPosting) => void;
  onToggleSave: (job: JobPosting) => void;
  onRequireAuth: (reason: string, action: GatedJobAction, job: JobPosting) => void;
  onCloseRecruitment?: (job: JobPosting) => void;
  onArchive?: (job: JobPosting) => void;
  onReport?: (job: JobPosting) => void;
  onOpenSafetyRules?: () => void;
}

export function JobDetailsModal({
  job,
  distanceKm,
  employerRating,
  currentUid,
  currentDisplayName = '',
  language = 'en',
  application,
  isSaved = false,
  autoRevealPhone = false,
  t,
  onClose,
  onApply,
  onChat,
  onToggleSave,
  onRequireAuth,
  onCloseRecruitment,
  onArchive,
  onReport,
  onOpenSafetyRules,
}: JobDetailsModalProps) {
  const [phone, setPhone] = useState<string | null>(null);
  const [loadingPhone, setLoadingPhone] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [withdrawReason, setWithdrawReason] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);

  useEffect(() => {
    if (!job) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [job, onClose]);

  const fetchPhone = async (target: JobPosting) => {
    if (!currentUid) {
      onRequireAuth(t.signInReasonCall, 'call', target);
      return;
    }
    if (target.contactPhone) {
      setPhone(target.contactPhone);
      return;
    }
    setLoadingPhone(true);
    const contactPath = `jobs/${target.id}/contact/info`;
    try {
      const snap = await getDoc(doc(db, 'jobs', target.id, 'contact', 'info'));
      if (snap.exists()) {
        const data = snap.data() as JobContactInfo;
        setPhone(data.contactPhone);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, contactPath);
    } finally {
      setLoadingPhone(false);
    }
  };

  useEffect(() => {
    setPhone(null);
    setConfirmWithdraw(false);
    setWithdrawReason('');
    if (job && currentUid && job.showPhone) {
      if (job.contactPhone) {
        setPhone(job.contactPhone);
      } else if (autoRevealPhone) {
        fetchPhone(job);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job?.id, currentUid, autoRevealPhone]);

  if (!job) return null;

  const isOwner = !!currentUid && job.employerId === currentUid;
  const isSampleJob = job.id.startsWith('sample_');
  const hasCoords = typeof job.lat === 'number' && typeof job.lng === 'number';
  const canWithdraw =
    !isOwner &&
    !isSampleJob &&
    !!application &&
    (application.status === 'pending' || application.status === 'accepted');

  const handleWithdraw = async () => {
    if (!application || !currentUid) return;
    setWithdrawing(true);
    const path = `applications/${application.id}`;
    try {
      await withdrawApplicationAtomically({
        app: application,
        uid: currentUid,
        displayName: currentDisplayName || application.workerName,
        reason: withdrawReason,
      });
      setConfirmWithdraw(false);
      setWithdrawReason('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-details-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto space-y-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="font-semibold text-teal-800">
                {t.categories[job.category]}
                {job.subCategory ? ` · ${job.subCategory}` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span>{t.schedules[job.scheduleType] || t.schedules.specific_date}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                {formatDateRangeLabel(job.workDate, job.endDate, job.numberOfDays)}
                {job.numberOfDays && job.numberOfDays > 1
                  ? ` (${job.numberOfDays} ${t.daysCountSuffix})`
                  : ''}
              </span>
            </div>
            <h2 id="job-details-title" className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900">
              {job.title}
            </h2>
            <p className="mt-1 text-sm font-medium text-slate-700">
              {job.shopName} · <span className="text-slate-500 font-normal">{job.employerName}</span>
            </p>
            {employerRating && employerRating.count > 0 && (
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-700">
                <span className="inline-flex items-center gap-1 font-semibold text-amber-800 font-mono-num">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500 shrink-0" />
                  <span>{employerRating.average.toFixed(1)}</span>
                  <span className="text-slate-500 font-normal">
                    ({employerRating.count} {t.ratingCountLabel})
                  </span>
                </span>
                {employerRating.topTags.map((tag) => (
                  <span key={tag} className="text-slate-600">
                    · {t.ratingTags[tag]}
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <span className="text-2xl font-bold text-slate-900 font-mono-num">
              {formatWage(job.wageAmount)}
            </span>
            <span className="ml-1.5 text-xs font-medium text-slate-600">
              {t.wageTypes[job.wageType]}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 font-mono-num">
            <Users className="w-4 h-4 text-slate-400" />
            <span>
              {job.workersNeeded} {t.workersNeededLabel}
            </span>
          </div>
        </div>

        <div className="space-y-2 text-sm text-slate-700">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
            <span>{job.shiftHours}</span>
          </div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
              <span>
                {job.locationLabel || `${job.area}, ${job.city}`}
                {job.pincode && !(job.locationLabel || '').includes(job.pincode)
                  ? ` · PIN ${job.pincode}`
                  : ''}
              </span>
            </div>
            {distanceKm !== null && distanceKm !== undefined && (
              <span className="font-mono-num text-xs font-semibold text-teal-800 whitespace-nowrap shrink-0">
                {formatDistanceKm(distanceKm)} {t.kmAway}
              </span>
            )}
          </div>
        </div>

        <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
          {job.description}
        </div>

        <NeverPayBanner t={t} compact onOpenSafetyRules={onOpenSafetyRules} />
        <StaySafeCard t={t} compact />

        {job.status === 'cancelled' && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 space-y-0.5">
            <div className="font-semibold">
              {t.statusCancelled} · {t.cancelledByEmployerLabel}
            </div>
            {job.cancelReason && <p className="text-red-800">{job.cancelReason}</p>}
          </div>
        )}

        {application && (
          <div
            className={`p-3 rounded-xl border text-xs space-y-1 ${
              application.status === 'withdrawn' || application.status === 'cancelled_by_employer'
                ? 'bg-red-50 border-red-200 text-red-900'
                : application.status === 'accepted'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="font-semibold">
              {application.status === 'accepted'
                ? t.acceptedBadge
                : application.status === 'declined'
                  ? t.declinedBadge
                  : application.status === 'withdrawn'
                    ? t.withdrawnBadge
                    : application.status === 'cancelled_by_employer'
                      ? t.cancelledByEmployerBadge
                      : t.appliedBadge}
            </div>
            {(application.status === 'withdrawn' ||
              application.status === 'cancelled_by_employer') &&
              application.cancelReason && <p>{application.cancelReason}</p>}
          </div>
        )}

        {confirmWithdraw && canWithdraw && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl space-y-2.5">
            <p className="text-xs font-bold text-red-900">{t.confirmWithdrawTitle}</p>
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
                disabled={withdrawing}
                onClick={handleWithdraw}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg"
              >
                <Undo2 className="w-3.5 h-3.5 shrink-0" />
                <span>{t.confirmWithdrawBtn}</span>
              </button>
              <button
                type="button"
                disabled={withdrawing}
                onClick={() => {
                  setConfirmWithdraw(false);
                  setWithdrawReason('');
                }}
                className="min-h-[44px] px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg"
              >
                {t.keepApplicationBtn}
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
          {job.showPhone ? (
            !currentUid ? (
              <button
                type="button"
                onClick={() => onRequireAuth(t.signInReasonCall, 'call', job)}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl"
              >
                <Phone className="w-4 h-4" />
                <span>{t.signInToSeePhone}</span>
              </button>
            ) : phone ? (
              <a
                href={`tel:${phone.replace(/\s+/g, '')}`}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl font-mono-num"
              >
                <Phone className="w-4 h-4" />
                <span>{phone} · {t.callShopper}</span>
              </a>
            ) : (
              <button
                type="button"
                disabled={loadingPhone}
                onClick={() => fetchPhone(job)}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl"
              >
                {loadingPhone ? <Loader2 className="w-4 h-4 animate-spin" /> : <Phone className="w-4 h-4" />}
                <span>{t.viewPhoneBtn}</span>
              </button>
            )
          ) : (
            <span className="text-xs text-slate-500">{t.phoneHiddenNote}</span>
          )}

          {hasCoords && (
            <>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${job.lat},${job.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl whitespace-nowrap"
              >
                <Navigation className="w-4 h-4 text-teal-700 shrink-0" />
                <span>{t.getDirectionsBtn}</span>
              </a>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${job.lat},${job.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4 text-teal-700 shrink-0" />
                <span>{t.openInGoogleMapsBtn}</span>
              </a>
            </>
          )}
          <a
            href={`https://www.google.com/search?q=${encodeURIComponent(
              [job.shopName, job.locationLabel || `${job.area}, ${job.city}`]
                .filter(Boolean)
                .join(' ')
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl whitespace-nowrap"
          >
            <Search className="w-4 h-4 text-teal-700 shrink-0" />
            <span>{t.searchOnGoogleBtn}</span>
          </a>

          <a
            href={buildGoogleCalendarUrl({
              title: `${job.title} (${job.shopName})`,
              workDate: job.workDate,
              endDate: job.endDate,
              numberOfDays: job.numberOfDays,
              shiftHours: job.shiftHours,
              location: job.locationLabel || `${job.area}, ${job.city}`,
              details: `${formatWage(job.wageAmount)} ${t.wageTypes[job.wageType]} · ${job.description}`,
            })}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
          >
            <Calendar className="w-4 h-4 text-teal-700" />
            <span>{t.addToGoogleCalendarBtn}</span>
          </a>

          {!isOwner && !isSampleJob && (
            <button
              type="button"
              onClick={() => {
                if (!currentUid) {
                  onRequireAuth(t.signInReasonSave, 'save', job);
                } else {
                  onToggleSave(job);
                }
              }}
              className={`min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl ${
                isSaved
                  ? 'bg-teal-50 text-teal-800 border border-teal-200'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-teal-700 text-teal-700' : ''}`} />
              <span>{isSaved ? t.savedJobBtn : t.saveJobBtn}</span>
            </button>
          )}

          {!isOwner && onArchive && (
            <button
              type="button"
              onClick={() => {
                onArchive(job);
                onClose();
              }}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-red-50 hover:text-red-700 rounded-xl transition-colors"
            >
              <Archive className="w-4 h-4 shrink-0" />
              <span>{t.archiveJobBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (speaking) {
                stopSpeechPlayback();
                setSpeaking(false);
                return;
              }
              const summary = `${job.title}. ${job.shopName}. ${formatWage(job.wageAmount)} ${
                t.wageTypes[job.wageType]
              }. ${job.shiftHours}. ${job.locationLabel || `${job.area}, ${job.city}`}. ${
                job.description
              }`;
              setSpeaking(true);
              speakTextAloud(summary, language, () => setSpeaking(false));
            }}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-xl"
          >
            <Volume2 className="w-4 h-4" />
            <span>{speaking ? t.listeningAudioBtn : t.listenJobBtn}</span>
          </button>

          {!isOwner && !isSampleJob && onReport && (
            <button
              type="button"
              onClick={() => {
                if (!currentUid) {
                  onRequireAuth(t.signInReasonReport, 'report', job);
                } else {
                  onClose();
                  onReport(job);
                }
              }}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl"
            >
              <Flag className="w-4 h-4 shrink-0" />
              <span>{t.reportBtn} / {t.blockBtn}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl"
          >
            {t.closeBtn}
          </button>
          {isOwner && job.status === 'open' && onCloseRecruitment && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onCloseRecruitment(job);
              }}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.closeRecruitmentBtn}</span>
            </button>
          )}
          {!isOwner && !isSampleJob && (
            <>
              {!application && job.status === 'open' && (
                <button
                  type="button"
                  onClick={() => {
                    if (!currentUid) {
                      onRequireAuth(t.signInReasonApply, 'apply', job);
                    } else {
                      onClose();
                      onApply(job);
                    }
                  }}
                  className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
                >
                  {t.applyNow}
                </button>
              )}
              {canWithdraw && !confirmWithdraw && (
                <button
                  type="button"
                  onClick={() => setConfirmWithdraw(true)}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl"
                >
                  <Undo2 className="w-4 h-4 shrink-0" />
                  <span>{t.withdrawBtn}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (!currentUid) {
                    onRequireAuth(t.signInReasonChat, 'chat', job);
                  } else {
                    onClose();
                    onChat(job);
                  }
                }}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl"
              >
                <MessageSquare className="w-4 h-4" />
                <span>{t.chatNow}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
