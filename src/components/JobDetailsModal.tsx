import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import {
  Bookmark,
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  ShieldCheck,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { TranslationDict } from '../i18n';
import { JobApplication, JobContactInfo, JobPosting, LanguageCode } from '../types';
import { buildGoogleCalendarUrl, formatDateRangeLabel, formatWage } from '../utils/dates';
import { formatDistanceKm } from '../utils/geo';
import { speakTextAloud, stopSpeechPlayback } from '../utils/speechPlayer';
import { GatedJobAction } from './JobCard';

interface JobDetailsModalProps {
  job: JobPosting | null;
  distanceKm?: number | null;
  currentUid: string | null;
  language?: LanguageCode;
  application?: JobApplication;
  isSaved?: boolean;
  autoRevealPhone?: boolean;
  t: TranslationDict;
  onClose: () => void;
  onApply: (job: JobPosting) => void;
  onChat: (job: JobPosting) => void;
  onAskSafety: (job: JobPosting) => void;
  onToggleSave: (job: JobPosting) => void;
  onRequireAuth: (reason: string, action: GatedJobAction, job: JobPosting) => void;
  onCloseRecruitment?: (job: JobPosting) => void;
}

export function JobDetailsModal({
  job,
  distanceKm,
  currentUid,
  language = 'en',
  application,
  isSaved = false,
  autoRevealPhone = false,
  t,
  onClose,
  onApply,
  onChat,
  onAskSafety,
  onToggleSave,
  onRequireAuth,
  onCloseRecruitment,
}: JobDetailsModalProps) {
  const [phone, setPhone] = useState<string | null>(null);
  const [loadingPhone, setLoadingPhone] = useState(false);
  const [speaking, setSpeaking] = useState(false);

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
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${job.lat},${job.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
            >
              <Navigation className="w-4 h-4 text-teal-700" />
              <span>{t.getDirectionsBtn}</span>
            </a>
          )}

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

          <button
            type="button"
            onClick={() => {
              onClose();
              onAskSafety(job);
            }}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{t.askSafetyHelp}</span>
          </button>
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
              {!application && (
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
