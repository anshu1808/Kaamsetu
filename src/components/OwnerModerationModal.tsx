import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { TranslationDict } from '../i18n';
import {
  DeletionExecutionSummary,
  fetchOwnerModerationSnapshot,
  processAccountDeletionAsOwner,
  reviewModerationItemAsOwner,
} from '../services/ownerAdmin';
import {
  AbuseReport,
  AccountDeletionRequest,
  ModerationQueueItem,
} from '../types';

interface OwnerModerationModalProps {
  isOpen: boolean;
  ownerUid: string;
  t: TranslationDict;
  onClose: () => void;
  onUpdated?: () => void;
}

export function OwnerModerationModal({
  isOpen,
  ownerUid,
  t,
  onClose,
  onUpdated,
}: OwnerModerationModalProps) {
  const [activeTab, setActiveTab] = useState<'reports' | 'deletions'>('reports');
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [queue, setQueue] = useState<ModerationQueueItem[]>([]);
  const [reports, setReports] = useState<AbuseReport[]>([]);
  const [deletions, setDeletions] = useState<AccountDeletionRequest[]>([]);

  const loadSnapshot = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const snap = await fetchOwnerModerationSnapshot();
      setQueue(snap.queue);
      setReports(snap.reports);
      setDeletions(snap.deletionRequests);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setStatusMsg(null);
    void loadSnapshot();
  }, [isOpen, loadSnapshot]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleReview = async (
    item: ModerationQueueItem,
    action: 'dismiss_unhide' | 'keep_hidden'
  ) => {
    setBusyKey(item.id);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const matchingReports = reports.filter(
        (r) => r.targetType === item.targetType && r.targetId === item.targetId
      );
      await reviewModerationItemAsOwner({
        item,
        action,
        ownerUid,
        matchingReports,
      });
      setStatusMsg(
        action === 'dismiss_unhide'
          ? t.ownerRestoredSuccessMsg
          : t.ownerKeptHiddenSuccessMsg
      );
      await loadSnapshot();
      onUpdated?.();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyKey(null);
    }
  };

  const handleProcessDeletion = async (req: AccountDeletionRequest) => {
    setBusyKey(`del_${req.uid}`);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const summary: DeletionExecutionSummary = await processAccountDeletionAsOwner({
        targetUid: req.uid,
        ownerUid,
      });
      setStatusMsg(
        `${t.ownerDeletionProcessedMsg} (${summary.deletedDocs} docs deleted, ${summary.anonymizedChats} chats & ${summary.anonymizedRatings} ratings anonymized).`
      );
      await loadSnapshot();
      onUpdated?.();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-mod-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl p-6 max-h-[90vh] overflow-y-auto space-y-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldAlert className="w-5 h-5 text-red-700 shrink-0" />
            <div className="min-w-0">
              <h2 id="owner-mod-title" className="text-lg font-bold text-slate-900">
                {t.ownerReviewTitle}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">{t.ownerReviewSub}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadSnapshot()}
              aria-label="Refresh"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.closeBtn}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`min-h-[40px] px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              activeTab === 'reports'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {t.ownerReportsTab} ({queue.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('deletions')}
            className={`min-h-[40px] px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              activeTab === 'deletions'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {t.ownerDeletionsTab} ({deletions.length})
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            {errorMsg}
          </div>
        )}

        {statusMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {loading && queue.length === 0 && deletions.length === 0 ? (
          <div className="py-10 flex items-center justify-center text-slate-500 gap-2 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading...</span>
          </div>
        ) : activeTab === 'reports' ? (
          queue.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-600">
              {t.ownerNoReportedItems}
            </div>
          ) : (
            <div className="space-y-3">
              {queue.map((item) => {
                const itemReports = reports.filter(
                  (r) => r.targetType === item.targetType && r.targetId === item.targetId
                );
                const isBusy = busyKey === item.id;
                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-800 font-semibold uppercase">
                            {item.targetType}
                          </span>
                          <span className="font-mono-num font-bold text-red-700">
                            {item.reportCount} reports
                          </span>
                          {item.hidden ? (
                            <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 font-semibold">
                              {t.ownerHiddenBadge}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">
                              {item.reviewStatus}
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 truncate">
                          {item.targetTitle}
                        </h3>
                        <p className="text-[11px] font-mono-num text-slate-500">
                          ID: {item.targetId}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleReview(item, 'dismiss_unhide')}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-white hover:bg-teal-50 border border-teal-300 disabled:opacity-50 rounded-lg"
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.ownerDismissUnhideBtn}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleReview(item, 'keep_hidden')}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg"
                        >
                          <EyeOff className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.ownerKeepHiddenBtn}</span>
                        </button>
                      </div>
                    </div>

                    {itemReports.length > 0 && (
                      <div className="pt-2 border-t border-slate-200 space-y-1.5">
                        {itemReports.map((rep) => (
                          <div
                            key={rep.id}
                            className="text-xs text-slate-700 flex flex-wrap items-baseline gap-2"
                          >
                            <span className="font-semibold text-slate-900">
                              {t.reportReasons[rep.reason]}
                            </span>
                            {rep.details && (
                              <span className="text-slate-600">— {rep.details}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
              {t.ownerAuthDeleteNote}
            </div>
            {deletions.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-600">
                {t.ownerNoDeletionRequests}
              </div>
            ) : (
              <div className="space-y-3">
                {deletions.map((req) => {
                  const isBusy = busyKey === `del_${req.uid}`;
                  const isDone = req.status === 'completed';
                  return (
                    <div
                      key={req.uid}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-800 font-semibold uppercase">
                            {req.role}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded font-semibold ${
                              isDone
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {isDone ? t.deletionCompletedBadge : 'requested'}
                          </span>
                        </div>
                        <div className="text-xs font-mono-num text-slate-800 break-all">
                          UID: {req.uid}
                        </div>
                        {req.reason && (
                          <div className="text-xs text-slate-600">
                            {t.deletionReasonLabel}: {req.reason}
                          </div>
                        )}
                      </div>

                      {!isDone && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleProcessDeletion(req)}
                          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg shrink-0"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{t.ownerProcessDeletionBtn}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
