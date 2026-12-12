import { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { TranslationDict } from '../i18n';
import { BLUEPRINT_LIMITS, JobPosting } from '../types';
import { sanitizeText } from '../utils/dates';
import { NeverPayBanner } from './NeverPayBanner';

interface ApplyModalProps {
  job: JobPosting | null;
  workerId: string;
  workerName: string;
  defaultPhone: string;
  t: TranslationDict;
  onClose: () => void;
  onApplied: () => void;
  onOpenSafetyRules?: () => void;
}

export function ApplyModal({
  job,
  workerId,
  workerName,
  defaultPhone,
  t,
  onClose,
  onApplied,
  onOpenSafetyRules,
}: ApplyModalProps) {
  const [phone, setPhone] = useState(defaultPhone);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!job) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [job, onClose]);

  if (!job) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const appId = `${job.id}_${workerId}`;
    const cleanPhone = sanitizeText(phone, BLUEPRINT_LIMITS.PHONE_MAX);
    const cleanNote = sanitizeText(note, BLUEPRINT_LIMITS.APPLICATION_NOTE_MAX);

    setSubmitting(true);
    try {
      const path = `applications/${appId}`;
      try {
        await setDoc(doc(db, 'applications', appId), {
          jobId: job.id,
          jobTitle: sanitizeText(job.title, BLUEPRINT_LIMITS.JOB_TITLE_MAX),
          jobCategory: job.category,
          employerId: job.employerId,
          employerName: sanitizeText(job.employerName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
          workerId,
          workerName: sanitizeText(workerName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
          workerPhone: cleanPhone,
          workerNote: cleanNote,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
      onApplied();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6"
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{t.applyModalTitle}</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {job.title} · {job.shopName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancel}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-4">
          <NeverPayBanner t={t} compact onOpenSafetyRules={onOpenSafetyRules} />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="text-xs font-medium text-slate-700">{t.optionalPhoneShare}</span>
            <input
              type="tel"
              maxLength={BLUEPRINT_LIMITS.PHONE_MAX}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 font-mono-num"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">{t.shortNoteForShopper}</span>
            <textarea
              rows={3}
              maxLength={BLUEPRINT_LIMITS.APPLICATION_NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="I live nearby and can reach at 9:00 AM."
              className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg"
            >
              {submitting ? '...' : t.submitApplication}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
