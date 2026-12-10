import { Phone, MessageSquare, Calendar, MapPin, Users, CheckCircle2 } from 'lucide-react';
import { TranslationDict } from '../i18n';
import { JobApplication, JobPosting } from '../types';
import { formatReadableDate, formatWage } from '../utils/dates';

interface JobCardProps {
  job: JobPosting;
  currentUid: string;
  application?: JobApplication;
  t: TranslationDict;
  onApply: (job: JobPosting) => void;
  onChat: (job: JobPosting) => void;
}

export function JobCard({
  job,
  currentUid,
  application,
  t,
  onApply,
  onChat,
}: JobCardProps) {
  const isOwner = job.employerId === currentUid;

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
          {job.title}
        </h3>
        <p className="mt-1 text-sm font-medium text-slate-700">
          {job.shopName} · <span className="text-slate-500 font-normal">{job.employerName}</span>
        </p>

        <p className="mt-3 text-sm text-slate-600 leading-relaxed line-clamp-3">
          {job.description}
        </p>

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
            <span>{job.shiftHours}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>
              {job.area}, {job.city}
            </span>
          </div>
        </div>
      </div>

      {/* Contact & Actions */}
      <div className="mt-5 pt-4 border-t border-slate-100 space-y-2.5">
        {job.showPhone && job.contactPhone ? (
          <div className="flex items-center justify-between gap-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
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
