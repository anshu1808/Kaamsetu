import { useEffect, useState } from 'react';
import { Send, ShieldCheck, X } from 'lucide-react';
import { TranslationDict } from '../i18n';
import { aiAskHelperChat } from '../services/aiClient';
import { JobPosting, LanguageCode, UserRole } from '../types';
import { VoiceMicButton } from './VoiceMicButton';

interface HelperChatDrawerProps {
  isOpen: boolean;
  isSignedIn: boolean;
  language: LanguageCode;
  role: UserRole;
  jobContext: JobPosting | null;
  t: TranslationDict;
  onClose: () => void;
  onRequireAuth?: () => void;
}

interface HelperTurn {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  safetyTips?: string[];
}

export function HelperChatDrawer({
  isOpen,
  isSignedIn,
  language,
  role,
  jobContext,
  t,
  onClose,
  onRequireAuth,
}: HelperChatDrawerProps) {
  const [turns, setTurns] = useState<HelperTurn[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const askQuestion = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || busy) return;
    if (!isSignedIn) {
      onRequireAuth?.();
      return;
    }

    setErrorMsg(null);
    const userTurn: HelperTurn = {
      id: `u_${Date.now()}`,
      sender: 'user',
      text: q,
    };
    setTurns((prev) => [...prev, userTurn]);
    setInput('');
    setBusy(true);

    try {
      const res = await aiAskHelperChat({
        message: q,
        language,
        role,
        jobContext: jobContext
          ? {
              title: jobContext.title,
              shopName: jobContext.shopName,
              area: `${jobContext.area}, ${jobContext.city}`,
              wageAmount: jobContext.wageAmount,
              wageType: jobContext.wageType,
              showPhone: jobContext.showPhone,
            }
          : undefined,
      });

      setTurns((prev) => [
        ...prev,
        {
          id: `b_${Date.now()}`,
          sender: 'bot',
          text: res.reply,
          safetyTips: res.safetyTips,
        },
      ]);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="helper-drawer-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-teal-800">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <h2 id="helper-drawer-title" className="text-base font-bold text-slate-900">
                {t.helperBotTitle}
              </h2>
            </div>
            <p className="text-xs text-slate-600 mt-1">{t.helperBotSubtitle}</p>
            {jobContext && (
              <p className="text-xs font-medium text-teal-800 mt-1.5">
                {jobContext.title} · {jobContext.shopName}
              </p>
            )}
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

        {/* Starter Quick Questions */}
        <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap gap-2 bg-slate-50">
          {[t.helperQuickQ1, t.helperQuickQ2, t.helperQuickQ3].map((q) => (
            <button
              key={q}
              type="button"
              disabled={busy}
              onClick={() => askQuestion(q)}
              className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:border-teal-600 rounded-lg transition-colors"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Conversation Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {turns.length === 0 && (
            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
              <p className="font-semibold text-slate-800">{t.safetyTitle}</p>
              <ul className="space-y-1.5">
                {t.safetyPoints.map((pt, i) => (
                  <li key={i}>
                    {i + 1}. {pt}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {turns.map((turn) => (
            <div
              key={turn.id}
              className={`flex flex-col ${
                turn.sender === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  turn.sender === 'user'
                    ? 'bg-teal-700 text-white rounded-br-sm'
                    : 'bg-slate-100 text-slate-900 rounded-bl-sm'
                }`}
              >
                <p>{turn.text}</p>
                {turn.safetyTips && turn.safetyTips.length > 0 && (
                  <ul className="mt-2.5 pt-2.5 border-t border-slate-200 space-y-1 text-xs text-slate-700">
                    {turn.safetyTips.map((tip, idx) => (
                      <li key={idx}>• {tip}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ))}

          {busy && (
            <div className="text-xs text-slate-500">Thinking...</div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(input);
          }}
          className="p-4 border-t border-slate-200 bg-white flex items-center gap-2"
        >
          <VoiceMicButton
            language={language}
            t={t}
            onTranscript={(spoken) => setInput((prev) => (prev ? `${prev} ${spoken}` : spoken))}
            onUnsupported={(msg) => setErrorMsg(msg)}
          />
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={400}
            placeholder={t.helperBotPlaceholder}
            className="flex-1 min-w-0 px-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label={t.sendBtn}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white rounded-xl transition-colors shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
