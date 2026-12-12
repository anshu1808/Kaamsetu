import { useEffect, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  Archive,
  Bookmark,
  Calendar,
  CheckCircle2,
  Flag,
  Languages,
  Loader2,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  ShieldCheck,
  Star,
  Users,
  Volume2,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { TranslationDict } from '../i18n';
import { aiTranslateJob } from '../services/aiClient';
import {
  EmployerRatingSummary,
  JobApplication,
  JobContactInfo,
  JobPosting,
  JobTranslationDoc,
  LanguageCode,
} from '../types';
import { formatDateRangeLabel, formatWage } from '../utils/dates';
import { formatDistanceKm } from '../utils/geo';
import { speakTextAloud, stopSpeechPlayback } from '../utils/speechPlayer';

export type GatedJobAction = 'apply' | 'chat' | 'call' | 'save' | 'report';

interface JobCardProps {
  job: JobPosting;
  distanceKm?: number | null;
  employerRating?: EmployerRatingSummary | null;
  currentUid: string | null;
  language: LanguageCode;
  autoTranslate: boolean;
  application?: JobApplication;
  isSaved?: boolean;
  t: TranslationDict;
  onApply: (job: JobPosting) => void;
  onChat: (job: JobPosting) => void;
  onAskSafety: (job: JobPosting) => void;
  onToggleSave?: (job: JobPosting) => void;
  onViewDetails?: (job: JobPosting) => void;
  onRequireAuth?: (reason: string, action: GatedJobAction, job: JobPosting) => void;
  onCloseRecruitment?: (job: JobPosting) => void;
  onArchive?: (job: JobPosting) => void;
  onReport?: (job: JobPosting) => void;
}

function computeSourceHash(job: JobPosting): string {
  const raw = `${job.title}|${job.description}|${job.shiftHours}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash * 31 + raw.charCodeAt(i)) | 0;
  }
  return `h_${Math.abs(hash).toString(36)}_${raw.length}`;
}

export function JobCard({
  job,
  distanceKm,
  employerRating,
  currentUid,
  language,
  autoTranslate,
  application,
  isSaved = false,
  t,
  onApply,
  onChat,
  onAskSafety,
  onToggleSave,
  onViewDetails,
  onRequireAuth,
  onCloseRecruitment,
  onArchive,
  onReport,
}: JobCardProps) {
  const isOwner = !!currentUid && job.employerId === currentUid;
  const isSampleJob = job.id.startsWith('sample_');
  const [showTranslated, setShowTranslated] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [cachedTrans, setCachedTrans] = useState<JobTranslationDoc | null>(null);
  const [translateError, setTranslateError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);

  const [revealedPhone, setRevealedPhone] = useState<string | null>(
    currentUid && job.showPhone && job.contactPhone ? job.contactPhone : null
  );
  const [loadingPhone, setLoadingPhone] = useState(false);

  useEffect(() => {
    if (!currentUid) {
      setRevealedPhone(null);
    } else if (job.showPhone && job.contactPhone) {
      setRevealedPhone(job.contactPhone);
    }
  }, [currentUid, job.showPhone, job.contactPhone]);

  const sourceHash = computeSourceHash(job);
  const hasCoords = typeof job.lat === 'number' && typeof job.lng === 'number';

  const loadOrFetchTranslation = async (userInitiated: boolean) => {
    setTranslateError(null);
    setTranslating(true);
    const cachePath = `jobs/${job.id}/translations/${language}`;
    try {
      const cacheRef = doc(db, 'jobs', job.id, 'translations', language);
      let snap;
      try {
        snap = await getDoc(cacheRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, cachePath);
      }

      if (snap && snap.exists()) {
        const cached = snap.data() as JobTranslationDoc;
        if (cached.sourceHash === sourceHash) {
          setCachedTrans(cached);
          setShowTranslated(true);
          setTranslating(false);
          return;
        }
      }

      if (!currentUid) {
        if (userInitiated && onRequireAuth) {
          onRequireAuth(t.aiTranslateBtn, 'apply', job);
        }
        setTranslating(false);
        return;
      }

      const translated = await aiTranslateJob({
        title: job.title,
        description: job.description,
        shiftHours: job.shiftHours,
        targetLanguage: language,
      });

      const docPayload: JobTranslationDoc = {
        lang: language,
        title: translated.title.slice(0, 150),
        description: translated.description.slice(0, 1500),
        shiftHours: translated.shiftHours.slice(0, 80),
        sourceHash,
        cachedBy: currentUid,
        createdAt: serverTimestamp(),
      };

      try {
        await setDoc(cacheRef, docPayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, cachePath);
      }

      setCachedTrans(docPayload);
      setShowTranslated(true);
    } catch (err: unknown) {
      setTranslateError(err instanceof Error ? err.message : String(err));
    } finally {
      setTranslating(false);
    }
  };

  useEffect(() => {
    setShowTranslated(false);
    setCachedTrans(null);
    if (autoTranslate) {
      loadOrFetchTranslation(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, autoTranslate, job.id]);

  const handleRevealPhone = async () => {
    if (!currentUid) {
      onRequireAuth?.(t.signInReasonCall, 'call', job);
      return;
    }
    if (revealedPhone) return;
    setLoadingPhone(true);
    const contactPath = `jobs/${job.id}/contact/info`;
    try {
      const snap = await getDoc(doc(db, 'jobs', job.id, 'contact', 'info'));
      if (snap.exists()) {
        const data = snap.data() as JobContactInfo;
        setRevealedPhone(data.contactPhone);
      } else if (job.contactPhone) {
        setRevealedPhone(job.contactPhone);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, contactPath);
    } finally {
      setLoadingPhone(false);
    }
  };

  const displayedTitle = showTranslated && cachedTrans ? cachedTrans.title : job.title;
  const displayedDesc =
    showTranslated && cachedTrans ? cachedTrans.description : job.description;
  const displayedShift =
    showTranslated && cachedTrans && cachedTrans.shiftHours
      ? cachedTrans.shiftHours
      : job.shiftHours;

  const renderApplicationStatus = () => {
    if (!application) return null;
    if (application.status === 'accepted') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {t.acceptedBadge}
        </span>
      );
    }
    if (application.status === 'declined') {
      return (
        <span className="text-xs font-semibold text-slate-500">
          {t.declinedBadge}
        </span>
      );
    }
    if (application.status === 'withdrawn') {
      return (
        <span className="text-xs font-semibold text-red-700">
          {t.withdrawnBadge}
        </span>
      );
    }
    if (application.status === 'cancelled_by_employer') {
      return (
        <span className="text-xs font-semibold text-red-700">
          {t.cancelledByEmployerBadge}
        </span>
      );
    }
    return (
      <span className="text-xs font-semibold text-amber-700">
        {t.appliedBadge}
      </span>
    );
  };

  return (
    <article
      id={`job-card-${job.id}`}
      className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between transition-colors hover:border-slate-300"
    >
      <div>
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {isSampleJob && (
              <span className="px-2 py-0.5 text-[11px] font-semibold bg-amber-100 text-amber-900 rounded-md">
                {t.sampleBadge}
              </span>
            )}
            <span className="font-medium text-slate-700">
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
          {renderApplicationStatus()}
        </div>

        <div className="mt-2.5 flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onViewDetails?.(job)}
            className="text-left text-lg font-bold text-slate-900 leading-snug hover:text-teal-800 transition-colors"
          >
            {displayedTitle}
          </button>
          {!isOwner && (!isSampleJob || onArchive) && (
            <div className="flex items-center gap-1.5 shrink-0">
              {!isSampleJob && (
                <button
                  type="button"
                  onClick={() => {
                    if (!currentUid) {
                      onRequireAuth?.(t.signInReasonSave, 'save', job);
                    } else {
                      onToggleSave?.(job);
                    }
                  }}
                  aria-label={isSaved ? t.savedJobBtn : t.saveJobBtn}
                  className={`min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
                    isSaved
                      ? 'bg-teal-50 text-teal-800 border border-teal-200'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-teal-700 text-teal-700' : ''}`} />
                  <span>{isSaved ? t.savedJobBtn : t.saveJobBtn}</span>
                </button>
              )}
              {onArchive && (
                <button
                  type="button"
                  onClick={() => onArchive(job)}
                  aria-label={t.archiveJobBtn}
                  title={t.archiveJobBtn}
                  className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>{t.archiveJobBtn}</span>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-slate-700">
            {job.shopName} · <span className="text-slate-500 font-normal">{job.employerName}</span>
          </p>
          {employerRating && employerRating.count > 0 && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 font-mono-num shrink-0">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500 shrink-0" />
              <span>{employerRating.average.toFixed(1)}</span>
              <span className="text-slate-500 font-normal">({employerRating.count})</span>
            </span>
          )}
        </div>

        <p className="mt-3 text-sm text-slate-600 leading-relaxed line-clamp-3">
          {displayedDesc}
        </p>

        {/* Translate, Safety & View Details utility links */}
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
          <button
            type="button"
            disabled={translating}
            onClick={() => {
              if (showTranslated) {
                setShowTranslated(false);
              } else if (cachedTrans && cachedTrans.sourceHash === sourceHash) {
                setShowTranslated(true);
              } else {
                loadOrFetchTranslation(true);
              }
            }}
            className="inline-flex items-center gap-1 font-medium text-teal-700 hover:text-teal-800 py-1"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>
              {translating
                ? t.aiTranslatingBtn
                : showTranslated
                  ? t.aiShowOriginalBtn
                  : t.aiTranslateBtn}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (speaking) {
                stopSpeechPlayback();
                setSpeaking(false);
                return;
              }
              const summary = `${displayedTitle}. ${job.shopName}. ${formatWage(
                job.wageAmount
              )} ${t.wageTypes[job.wageType]}. ${displayedShift}. ${
                job.locationLabel || `${job.area}, ${job.city}`
              }. ${displayedDesc}`;
              setSpeaking(true);
              speakTextAloud(summary, language, () => setSpeaking(false));
            }}
            className="inline-flex items-center gap-1 font-medium text-teal-700 hover:text-teal-800 py-1"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{speaking ? t.listeningAudioBtn : t.listenJobBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => onAskSafety(job)}
            className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 py-1"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{t.askSafetyHelp}</span>
          </button>

          {!isOwner && !isSampleJob && onReport && (
            <button
              type="button"
              onClick={() => {
                if (!currentUid) {
                  onRequireAuth?.(t.signInReasonReport, 'report', job);
                } else {
                  onReport(job);
                }
              }}
              className="inline-flex items-center gap-1 font-medium text-red-700 hover:text-red-800 py-1"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>{t.reportBtn}</span>
            </button>
          )}

          {onViewDetails && (
            <button
              type="button"
              onClick={() => onViewDetails(job)}
              className="font-medium text-slate-700 hover:text-slate-900 underline py-1"
            >
              {t.viewDetailsBtn}
            </button>
          )}
        </div>

        {translateError && (
          <p className="mt-1 text-xs text-red-700">{translateError}</p>
        )}

        <div className="mt-4 pt-4 border-t border-slate-100 flex items-baseline justify-between gap-3">
          <div>
            <span className="text-2xl font-bold text-slate-900 font-mono-num">
              {formatWage(job.wageAmount)}
            </span>
            <span className="ml-1.5 text-xs font-medium text-slate-600">
              {t.wageTypes[job.wageType]}
            </span>
          </div>
          <div className="flex items-center gap-1 text-xs text-slate-600 font-mono-num">
            <Users className="w-3.5 h-3.5 text-slate-400" />
            <span>
              {job.workersNeeded} {t.workersNeededLabel}
            </span>
          </div>
        </div>

        <div className="mt-3 space-y-1.5 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{displayedShift}</span>
          </div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">
                {job.locationLabel || `${job.area}, ${job.city}`}
                {job.pincode && !(job.locationLabel || '').includes(job.pincode)
                  ? ` · PIN ${job.pincode}`
                  : ''}
              </span>
            </div>
            {distanceKm !== null && distanceKm !== undefined ? (
              <span className="font-mono-num font-semibold text-teal-800 whitespace-nowrap shrink-0">
                {formatDistanceKm(distanceKm)} {t.kmAway}
              </span>
            ) : !hasCoords ? (
              <span className="text-slate-400 whitespace-nowrap shrink-0">
                {t.locationNotSet}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Contact & Actions */}
      <div className="mt-5 pt-4 border-t border-slate-100 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {job.showPhone ? (
            !currentUid ? (
              <button
                type="button"
                onClick={() => onRequireAuth?.(t.signInReasonCall, 'call', job)}
                className="min-h-[38px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors"
              >
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <span>{t.signInToSeePhone}</span>
              </button>
            ) : revealedPhone ? (
              <div className="flex-1 flex items-center justify-between gap-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                <span className="font-mono-num font-medium">{revealedPhone}</span>
                <a
                  href={`tel:${revealedPhone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{t.callShopper}</span>
                </a>
              </div>
            ) : (
              <button
                type="button"
                disabled={loadingPhone}
                onClick={handleRevealPhone}
                className="min-h-[38px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors"
              >
                {loadingPhone ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{t.viewPhoneBtn}</span>
              </button>
            )
          ) : (
            <div className="text-xs text-slate-500">{t.phoneHiddenNote}</div>
          )}

          {hasCoords && (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${job.lat},${job.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Navigation className="w-3.5 h-3.5 text-teal-700" />
              <span>{t.getDirectionsBtn}</span>
            </a>
          )}
        </div>

        {!isOwner && !isSampleJob && (
          <div className="flex items-center gap-2">
            {!application && job.status === 'open' && (
              <button
                type="button"
                onClick={() => {
                  if (!currentUid) {
                    onRequireAuth?.(t.signInReasonApply, 'apply', job);
                  } else {
                    onApply(job);
                  }
                }}
                className="min-h-[44px] flex-1 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
              >
                {t.applyNow}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (!currentUid) {
                  onRequireAuth?.(t.signInReasonChat, 'chat', job);
                } else {
                  onChat(job);
                }
              }}
              className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{t.chatNow}</span>
            </button>
          </div>
        )}

        {isOwner && job.status === 'open' && onCloseRecruitment && (
          <button
            type="button"
            onClick={() => onCloseRecruitment(job)}
            className="min-h-[44px] w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{t.closeRecruitmentBtn}</span>
          </button>
        )}
      </div>
    </article>
  );
}
