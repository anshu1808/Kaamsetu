import { useEffect, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  Calendar,
  CheckCircle2,
  Languages,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { TranslationDict } from '../i18n';
import { aiTranslateJob } from '../services/aiClient';
import {
  JobApplication,
  JobPosting,
  JobTranslationDoc,
  LanguageCode,
} from '../types';
import { formatReadableDate, formatWage } from '../utils/dates';
import { formatDistanceKm } from '../utils/geo';

interface JobCardProps {
  job: JobPosting;
  distanceKm?: number | null;
  currentUid: string;
  language: LanguageCode;
  autoTranslate: boolean;
  application?: JobApplication;
  t: TranslationDict;
  onApply: (job: JobPosting) => void;
  onChat: (job: JobPosting) => void;
  onAskSafety: (job: JobPosting) => void;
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
  currentUid,
  language,
  autoTranslate,
  application,
  t,
  onApply,
  onChat,
  onAskSafety,
}: JobCardProps) {
  const isOwner = job.employerId === currentUid;
  const [showTranslated, setShowTranslated] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [cachedTrans, setCachedTrans] = useState<JobTranslationDoc | null>(null);
  const [translateError, setTranslateError] = useState<string | null>(null);

  const sourceHash = computeSourceHash(job);
  const hasCoords = typeof job.lat === 'number' && typeof job.lng === 'number';

  const loadOrFetchTranslation = async () => {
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
      loadOrFetchTranslation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, autoTranslate, job.id]);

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
    return (
      <span className="text-xs font-semibold text-amber-700">
        {t.appliedBadge}
      </span>
    );
  };

  return (
    <article className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between transition-colors hover:border-slate-300">
      <div>
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-medium text-slate-700">{t.categories[job.category]}</span>
            <span aria-hidden="true">·</span>
            <span>{t.schedules[job.scheduleType]}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{formatReadableDate(job.workDate)}</span>
          </div>
          {renderApplicationStatus()}
        </div>

        <h3 className="mt-2.5 text-lg font-bold text-slate-900 leading-snug">
          {displayedTitle}
        </h3>
        <p className="mt-1 text-sm font-medium text-slate-700">
          {job.shopName} · <span className="text-slate-500 font-normal">{job.employerName}</span>
        </p>

        <p className="mt-3 text-sm text-slate-600 leading-relaxed line-clamp-3">
          {displayedDesc}
        </p>

        {/* Translate & Safety utility links */}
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
                loadOrFetchTranslation();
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
            onClick={() => onAskSafety(job)}
            className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 py-1"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{t.askSafetyHelp}</span>
          </button>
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
          {job.showPhone && job.contactPhone ? (
            <div className="flex-1 flex items-center justify-between gap-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              <span className="font-mono-num font-medium">{job.contactPhone}</span>
              <a
                href={`tel:${job.contactPhone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>{t.callShopper}</span>
              </a>
            </div>
          ) : (
            <div className="text-xs text-slate-500">{t.phoneHiddenNote}</div>
          )}

          {hasCoords && (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${job.lat},${job.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Navigation className="w-3.5 h-3.5 text-teal-700" />
              <span>{t.getDirectionsBtn}</span>
            </a>
          )}
        </div>

        {!isOwner && (
          <div className="flex items-center gap-2">
            {!application && (
              <button
                type="button"
                onClick={() => onApply(job)}
                className="min-h-[44px] flex-1 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
              >
                {t.applyNow}
              </button>
            )}
            <button
              type="button"
              onClick={() => onChat(job)}
              className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{t.chatNow}</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
