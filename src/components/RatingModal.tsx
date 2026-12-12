import { useEffect, useState } from 'react';
import { Loader2, Star, X } from 'lucide-react';
import { TranslationDict } from '../i18n';
import { submitWorkRating } from '../services/trustSafety';
import {
  BLUEPRINT_LIMITS,
  RATING_TAGS_FOR_SHOPPER,
  RATING_TAGS_FOR_WORKER,
  RatingTag,
  UserRole,
} from '../types';

export interface RatingTarget {
  jobId: string;
  jobTitle: string;
  applicationId: string;
  rateeId: string;
  rateeName: string;
  rateeRole: UserRole;
}

interface RatingModalProps {
  isOpen: boolean;
  raterId: string;
  raterName: string;
  raterRole: UserRole;
  target: RatingTarget | null;
  t: TranslationDict;
  onClose: () => void;
  onRated: () => void;
}

export function RatingModal({
  isOpen,
  raterId,
  raterName,
  raterRole,
  target,
  t,
  onClose,
  onRated,
}: RatingModalProps) {
  const [stars, setStars] = useState<number>(5);
  const [selectedTags, setSelectedTags] = useState<RatingTag[]>([]);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStars(5);
      setSelectedTags([]);
      setComment('');
      setErrorMsg(null);
    }
  }, [isOpen, target?.jobId, target?.rateeId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !target) return null;

  const availableTags: readonly RatingTag[] =
    target.rateeRole === 'shopper'
      ? RATING_TAGS_FOR_SHOPPER
      : RATING_TAGS_FOR_WORKER;

  const toggleTag = (tag: RatingTag) => {
    setSelectedTags((prev) => {
      if (prev.includes(tag)) {
        return prev.filter((item) => item !== tag);
      }
      if (prev.length >= BLUEPRINT_LIMITS.RATING_TAGS_MAX) {
        return prev;
      }
      return [...prev, tag];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (stars < 1 || stars > 5) {
      setErrorMsg(t.ratingStarsRequiredErr);
      return;
    }

    setBusy(true);
    try {
      await submitWorkRating({
        jobId: target.jobId,
        jobTitle: target.jobTitle,
        applicationId: target.applicationId,
        raterId,
        raterName,
        raterRole,
        rateeId: target.rateeId,
        rateeName: target.rateeName,
        rateeRole: target.rateeRole,
        stars,
        tags: selectedTags,
        comment,
      });
      onRated();
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rating-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 max-h-[90vh] overflow-y-auto space-y-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="rating-modal-title" className="text-lg font-bold text-slate-900">
              {t.ratingModalTitle}
            </h2>
            <p className="text-xs text-slate-600 mt-1 truncate">
              {target.rateeName} · {target.jobTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700">
              {t.ratingStarsLabel}
            </div>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((value) => {
                const active = value <= stars;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setStars(value)}
                    aria-label={`${value} stars`}
                    className={`min-h-[48px] min-w-[48px] flex-1 flex items-center justify-center rounded-xl border transition-colors ${
                      active
                        ? 'bg-amber-50 border-amber-400 text-amber-500'
                        : 'bg-white border-slate-200 text-slate-300 hover:border-slate-300'
                    }`}
                  >
                    <Star className={`w-6 h-6 ${active ? 'fill-amber-400' : ''}`} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700">
              {t.ratingQuickTagsLabel}
            </div>
            <div className="flex flex-wrap gap-2">
              {availableTags.map((tag) => {
                const selected = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    aria-pressed={selected}
                    className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                      selected
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {t.ratingTags[tag]}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">
              {t.ratingCommentLabel}
            </span>
            <textarea
              rows={2}
              maxLength={BLUEPRINT_LIMITS.RATING_COMMENT_MAX}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t.ratingCommentPlaceholder}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-xl"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
              <span>{t.submitRatingBtn}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
