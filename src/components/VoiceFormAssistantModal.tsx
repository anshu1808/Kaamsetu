import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eraser,
  Loader2,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { TranslationDict } from '../i18n';
import {
  aiAssistantFormStep,
  AssistantJobPatch,
  AssistantProfilePatch,
} from '../services/aiClient';
import { LanguageCode } from '../types';
import { formatLocalYyyyMmDd } from '../utils/dates';
import { speakTextAloud, stopSpeechPlayback } from '../utils/speechPlayer';
import { VoiceMicButton } from './VoiceMicButton';

interface AssistantTurn {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
}

interface VoiceFormAssistantModalProps {
  isOpen: boolean;
  mode: 'job_post' | 'profile';
  language: LanguageCode;
  currentDraft: Record<string, unknown>;
  t: TranslationDict;
  onClose: () => void;
  onApplyJobPatch?: (patch: AssistantJobPatch) => void;
  onApplyProfilePatch?: (patch: AssistantProfilePatch) => void;
  onCancelAndErase?: () => void;
}

export function VoiceFormAssistantModal({
  isOpen,
  mode,
  language,
  currentDraft,
  t,
  onClose,
  onApplyJobPatch,
  onApplyProfilePatch,
  onCancelAndErase,
}: VoiceFormAssistantModalProps) {
  const [turns, setTurns] = useState<AssistantTurn[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [readAloud, setReadAloud] = useState(true);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [isComplete, setIsComplete] = useState(false);
  const [mergedJobPatch, setMergedJobPatch] = useState<AssistantJobPatch>({});
  const [mergedProfilePatch, setMergedProfilePatch] = useState<AssistantProfilePatch>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      stopSpeechPlayback();
      return;
    }
    setTurns([]);
    setMissingFields([]);
    setIsComplete(false);
    setMergedJobPatch({});
    setMergedProfilePatch({});
    setErrorMsg(null);
    setInput('');
  }, [isOpen, mode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopSpeechPlayback();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sendMessage = async (rawText: string) => {
    const msg = rawText.trim();
    if (!msg || busy) return;

    setErrorMsg(null);
    const userTurn: AssistantTurn = {
      id: `u_${Date.now()}`,
      sender: 'user',
      text: msg,
    };
    const nextTurns = [...turns, userTurn];
    setTurns(nextTurns);
    setInput('');
    setBusy(true);

    try {
      const combinedDraft =
        mode === 'job_post'
          ? { ...currentDraft, ...mergedJobPatch }
          : { ...currentDraft, ...mergedProfilePatch };

      const res = await aiAssistantFormStep({
        mode,
        message: msg,
        language,
        todayDate: formatLocalYyyyMmDd(0),
        currentDraft: combinedDraft,
        history: nextTurns.slice(-6).map((item) => ({
          sender: item.sender,
          text: item.text,
        })),
      });

      // Live incremental sync: apply extracted fields immediately into form boxes on each turn
      if (mode === 'job_post' && res.jobPatch && Object.keys(res.jobPatch).length > 0) {
        setMergedJobPatch((prev) => ({ ...prev, ...res.jobPatch }));
        onApplyJobPatch?.(res.jobPatch);
      }
      if (mode === 'profile' && res.profilePatch && Object.keys(res.profilePatch).length > 0) {
        setMergedProfilePatch((prev) => ({ ...prev, ...res.profilePatch }));
        onApplyProfilePatch?.(res.profilePatch);
      }

      setMissingFields(res.missingFields || []);
      setIsComplete(Boolean(res.isComplete));

      const botTurn: AssistantTurn = {
        id: `a_${Date.now()}`,
        sender: 'assistant',
        text: res.reply,
      };
      setTurns((prev) => [...prev, botTurn]);

      if (readAloud && res.reply) {
        speakTextAloud(res.reply, language);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDoneAndClose = () => {
    stopSpeechPlayback();
    onClose();
  };

  const handleCancelAndErase = () => {
    stopSpeechPlayback();
    onCancelAndErase?.();
    setMergedJobPatch({});
    setMergedProfilePatch({});
    setTurns([]);
    onClose();
  };

  const hasCollectedAnyField =
    mode === 'job_post'
      ? Object.keys(mergedJobPatch).length > 0
      : Object.keys(mergedProfilePatch).length > 0;

  const samplePrompts =
    mode === 'job_post'
      ? [t.assistantSample1, t.assistantSample2]
      : [t.assistantSampleProfile1];

  return (
    <div
      onClick={handleDoneAndClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-assistant-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-400 shrink-0" />
              <h2 id="voice-assistant-title" className="text-base sm:text-lg font-bold">
                {t.assistantTitle}
              </h2>
            </div>
            <p className="text-xs text-slate-300 mt-1">{t.assistantSub}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                const next = !readAloud;
                setReadAloud(next);
                if (!next) stopSpeechPlayback();
              }}
              aria-label={readAloud ? t.assistantReadAloudOn : t.assistantReadAloudOff}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                readAloud
                  ? 'bg-teal-500/20 text-teal-200 border border-teal-400/40'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {readAloud ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">
                {readAloud ? t.assistantReadAloudOn : t.assistantReadAloudOff}
              </span>
            </button>
            <button
              type="button"
              onClick={handleDoneAndClose}
              aria-label={t.closeBtn}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* One-tap voice prompt examples */}
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 space-y-2">
          <div className="flex flex-wrap gap-2">
            {samplePrompts.map((sample) => (
              <button
                key={sample}
                type="button"
                disabled={busy}
                onClick={() => sendMessage(sample)}
                className="text-left text-xs font-medium text-teal-900 bg-white hover:bg-teal-50 border border-teal-200 rounded-xl px-3 py-2 transition-colors"
              >
                “{sample}”
              </button>
            ))}
          </div>
        </div>

        {/* Conversation & Extracted Preview */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {turns.length === 0 && (
            <div className="p-4 rounded-xl bg-teal-50/70 border border-teal-200 text-xs text-slate-700 leading-relaxed">
              {t.assistantSpeakHint}
            </div>
          )}

          {turns.map((turn) => (
            <div
              key={turn.id}
              className={`flex ${turn.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  turn.sender === 'user'
                    ? 'bg-teal-700 text-white rounded-br-sm'
                    : 'bg-slate-100 text-slate-900 rounded-bl-sm'
                }`}
              >
                {turn.text}
              </div>
            </div>
          ))}

          {busy && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-700" />
              <span>{t.assistantProcessingLabel}</span>
            </div>
          )}

          {hasCollectedAnyField && (
            <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>{isComplete ? t.assistantCompleteMsg : t.assistantLiveSyncedNote}</span>
                </span>
              </div>

              {mode === 'job_post' && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-slate-700">
                  {mergedJobPatch.title && <div>• {mergedJobPatch.title}</div>}
                  {mergedJobPatch.shopName && <div>• {mergedJobPatch.shopName}</div>}
                  {mergedJobPatch.wageAmount && (
                    <div className="font-mono-num">
                      • ₹{mergedJobPatch.wageAmount} ({mergedJobPatch.wageType || 'daily'})
                    </div>
                  )}
                  {mergedJobPatch.numberOfDays && mergedJobPatch.numberOfDays > 1 && (
                    <div className="font-mono-num">
                      • {mergedJobPatch.numberOfDays} {t.daysCountSuffix}
                    </div>
                  )}
                  {mergedJobPatch.workersNeeded && (
                    <div className="font-mono-num">
                      • {mergedJobPatch.workersNeeded} {t.workersNeededLabel}
                    </div>
                  )}
                  {(mergedJobPatch.area || mergedJobPatch.city) && (
                    <div>
                      • {[mergedJobPatch.area, mergedJobPatch.city].filter(Boolean).join(', ')}
                    </div>
                  )}
                  {mergedJobPatch.contactPhone && (
                    <div className="font-mono-num">• {mergedJobPatch.contactPhone}</div>
                  )}
                </div>
              )}

              {mode === 'profile' && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-slate-700">
                  {mergedProfilePatch.displayName && <div>• {mergedProfilePatch.displayName}</div>}
                  {mergedProfilePatch.role && <div>• {mergedProfilePatch.role}</div>}
                  {mergedProfilePatch.phone && (
                    <div className="font-mono-num">• {mergedProfilePatch.phone}</div>
                  )}
                  {(mergedProfilePatch.area || mergedProfilePatch.city) && (
                    <div>
                      • {[mergedProfilePatch.area, mergedProfilePatch.city].filter(Boolean).join(', ')}
                    </div>
                  )}
                </div>
              )}

              {missingFields.length > 0 && (
                <div className="text-amber-800 pt-1">
                  <span className="font-semibold">{t.assistantMissingFields}</span>{' '}
                  {missingFields.join(', ')}
                </div>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 space-y-1">
              <p className="font-semibold">{errorMsg}</p>
              <p className="text-red-700">{t.aiManualFallbackNote}</p>
            </div>
          )}
        </div>

        {/* Input & Cancel/Done Controls */}
        <div className="p-4 border-t border-slate-200 bg-white space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2"
          >
            <VoiceMicButton
              language={language}
              t={t}
              onTranscript={(spoken) => {
                sendMessage(spoken);
              }}
              onUnsupported={(msg) => setErrorMsg(msg)}
            />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={500}
              placeholder={t.assistantSpeakHint}
              className="flex-1 min-w-0 px-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label={t.sendBtn}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          {(hasCollectedAnyField || turns.length > 0) && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
              {onCancelAndErase && hasCollectedAnyField && (
                <button
                  type="button"
                  onClick={handleCancelAndErase}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl transition-colors"
                >
                  <Eraser className="w-4 h-4 shrink-0" />
                  <span>{t.assistantCancelEraseBtn}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleDoneAndClose}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{t.assistantApplyFormBtn}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
