import { useEffect, useState } from 'react';
import { Ban, CheckCircle2, Flag, Loader2, X } from 'lucide-react';
import { TranslationDict } from '../i18n';
import {
  blockJobPost,
  blockUserAccount,
  submitAbuseReport,
} from '../services/trustSafety';
import { BLUEPRINT_LIMITS, ReportReason, ReportTargetType } from '../types';

export interface ReportTarget {
  targetType: ReportTargetType;
  targetId: string;
  targetJobId?: string;
  jobTitle?: string;
  shopName?: string;
  reportedUserId?: string;
  reportedUserName?: string;
}

interface ReportBlockModalProps {
  isOpen: boolean;
  uid: string | null;
  target: ReportTarget | null;
  t: TranslationDict;
  onClose: () => void;
  onCompleted?: (message: string) => void;
}

const REPORT_REASONS: ReportReason[] = [
  'advance_fee_scam',
  'fake_job',
  'abusive_behavior',
  'harassment',
  'wrong_info',
  'spam',
  'other',
];

export function ReportBlockModal({
  isOpen,
  uid,
  target,
  t,
  onClose,
  onCompleted,
}: ReportBlockModalProps) {
  const [reason, setReason] = useState<ReportReason>('advance_fee_scam');
  const [details, setDetails] = useState('');
  const [alsoBlockUser, setAlsoBlockUser] = useState(true);
  const [alsoHideJob, setAlsoHideJob] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setReason('advance_fee_scam');
      setDetails('');
      setAlsoBlockUser(true);
      setAlsoHideJob(true);
      setErrorMsg(null);
      setStatusMsg(null);
    }
  }, [isOpen, target?.targetId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !target || !uid) return null;

  const blockUserTargetId =
    target.targetType === 'user' ? target.targetId : target.reportedUserId;
  const blockUserTargetName =
    target.reportedUserName || target.shopName || 'User';
  const canBlockUser = !!blockUserTargetId && blockUserTargetId !== uid;
  const canHideJob = target.targetType === 'job';

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const outcome = await submitAbuseReport({
        reporterId: uid,
        targetType: target.targetType,
        targetId: target.targetId,
        targetTitle: target.jobTitle || target.reportedUserName || target.shopName,
        targetJobId: target.targetJobId,
        reportedUserId: canBlockUser ? blockUserTargetId : undefined,
        reason,
        details,
      });

      if (alsoBlockUser && canBlockUser && blockUserTargetId) {
        await blockUserAccount({
          uid,
          blockedUid: blockUserTargetId,
          blockedName: blockUserTargetName,
          reason: t.reportReasons[reason],
        });
      }

      if (alsoHideJob && canHideJob) {
        await blockJobPost({
          uid,
          jobId: target.targetId,
          jobTitle: target.jobTitle || 'Work Post',
          shopName: target.shopName || 'Shop',
        });
      }

      const msg =
        outcome === 'already_reported'
          ? t.alreadyReportedMsg
          : outcome === 'auto_hidden'
            ? t.reportAutoHiddenMsg
            : t.reportSubmittedMsg;
      setStatusMsg(msg);
      onCompleted?.(msg);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleBlockOnly = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      if (canBlockUser && blockUserTargetId) {
        await blockUserAccount({
          uid,
          blockedUid: blockUserTargetId,
          blockedName: blockUserTargetName,
          reason: t.reportReasons[reason],
        });
      }
      if (canHideJob) {
        await blockJobPost({
          uid,
          jobId: target.targetId,
          jobTitle: target.jobTitle || 'Work Post',
          shopName: target.shopName || 'Shop',
        });
      }
      setStatusMsg(t.blockedSuccessMsg);
      onCompleted?.(t.blockedSuccessMsg);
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
      aria-labelledby="report-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 max-h-[90vh] overflow-y-auto space-y-4"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-red-700">
              <Flag className="w-5 h-5 shrink-0" />
              <h2 id="report-modal-title" className="text-lg font-bold text-slate-900">
                {target.targetType === 'job' ? t.reportJobTitle : t.reportUserTitle}
              </h2>
            </div>
            <p className="text-xs text-slate-600 mt-1 truncate">
              {target.jobTitle || target.reportedUserName || target.shopName}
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

        {statusMsg ? (
          <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-900 space-y-3">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-5 h-5 text-teal-700 shrink-0" />
              <span>{statusMsg}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
            >
              {t.closeBtn}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitReport} className="space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-800">
                {t.reportReasonLabel}
              </div>
              <div className="grid grid-cols-1 gap-2">
                {REPORT_REASONS.map((r) => (
                  <label
                    key={r}
                    className={`min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs sm:text-sm cursor-pointer transition-colors ${
                      reason === r
                        ? 'border-red-600 bg-red-50/70 text-slate-900 font-semibold'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="report-reason"
                      checked={reason === r}
                      onChange={() => setReason(r)}
                      className="w-4 h-4 accent-red-600 shrink-0"
                    />
                    <span>{t.reportReasons[r]}</span>
                  </label>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">
                {t.reportDetailsLabel}
              </span>
              <textarea
                rows={2}
                maxLength={BLUEPRINT_LIMITS.REPORT_DETAILS_MAX}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={t.reportDetailsPlaceholder}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </label>

            <div className="space-y-2 pt-1">
              {canBlockUser && (
                <label className="min-h-[40px] flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alsoBlockUser}
                    onChange={(e) => setAlsoBlockUser(e.target.checked)}
                    className="w-4 h-4 accent-slate-900 rounded shrink-0"
                  />
                  <span>{t.alsoBlockUserToggle}</span>
                </label>
              )}
              {canHideJob && (
                <label className="min-h-[40px] flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alsoHideJob}
                    onChange={(e) => setAlsoHideJob(e.target.checked)}
                    className="w-4 h-4 accent-slate-900 rounded shrink-0"
                  />
                  <span>{t.alsoHideJobToggle}</span>
                </label>
              )}
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              {(canBlockUser || canHideJob) && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleBlockOnly}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-xl"
                >
                  <Ban className="w-4 h-4 shrink-0" />
                  <span>{t.blockOnlyBtn}</span>
                </button>
              )}
              <button
                type="submit"
                disabled={busy}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-xl"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <Flag className="w-4 h-4 shrink-0" />
                )}
                <span>{t.submitReportBtn}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
