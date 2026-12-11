import { LANGUAGES } from '../i18n';
import { aiSpeakText } from '../services/aiClient';
import { LanguageCode } from '../types';

let activeAudio: HTMLAudioElement | null = null;
let speechTimeout: number | null = null;

export function stopSpeechPlayback(): void {
  if (speechTimeout !== null && typeof window !== 'undefined') {
    window.clearTimeout(speechTimeout);
    speechTimeout = null;
  }
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // Ignore cleanup errors
    }
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export async function speakTextAloud(
  text: string,
  language: LanguageCode,
  onDone?: () => void
): Promise<void> {
  stopSpeechPlayback();
  const trimmed = text.trim();
  if (!trimmed) {
    onDone?.();
    return;
  }

  try {
    const res = await aiSpeakText({ text: trimmed.slice(0, 440), language });
    if (res.audioBase64) {
      const audio = new Audio(`data:${res.mimeType || 'audio/wav'};base64,${res.audioBase64}`);
      activeAudio = audio;
      audio.onended = () => {
        if (activeAudio === audio) activeAudio = null;
        onDone?.();
      };
      audio.onerror = () => {
        if (activeAudio === audio) activeAudio = null;
        speakWithBrowserSynthesis(trimmed, language, onDone);
      };
      await audio.play();
      return;
    }
  } catch {
    activeAudio = null;
    // Fall through to browser speechSynthesis fallback
  }

  speakWithBrowserSynthesis(trimmed, language, onDone);
}

function speakWithBrowserSynthesis(
  text: string,
  language: LanguageCode,
  onDone?: () => void
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onDone?.();
    return;
  }

  let finished = false;
  const finishOnce = () => {
    if (finished) return;
    finished = true;
    if (speechTimeout !== null) {
      window.clearTimeout(speechTimeout);
      speechTimeout = null;
    }
    onDone?.();
  };

  try {
    const utter = new SpeechSynthesisUtterance(text);
    const speechLang =
      LANGUAGES.find((l) => l.code === language)?.speechLang || 'en-IN';
    utter.lang = speechLang;
    utter.rate = 0.95;
    utter.onend = finishOnce;
    utter.onerror = finishOnce;
    const safetyMs = Math.max(5000, Math.min(25000, text.length * 140));
    speechTimeout = window.setTimeout(finishOnce, safetyMs);
    window.speechSynthesis.speak(utter);
  } catch {
    finishOnce();
  }
}
