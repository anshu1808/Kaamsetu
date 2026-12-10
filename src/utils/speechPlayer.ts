import { LANGUAGES } from '../i18n';
import { aiSpeakText } from '../services/aiClient';
import { LanguageCode } from '../types';

let activeAudio: HTMLAudioElement | null = null;

export function stopSpeechPlayback(): void {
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
  try {
    const utter = new SpeechSynthesisUtterance(text);
    const speechLang =
      LANGUAGES.find((l) => l.code === language)?.speechLang || 'en-IN';
    utter.lang = speechLang;
    utter.rate = 0.95;
    utter.onend = () => onDone?.();
    utter.onerror = () => onDone?.();
    window.speechSynthesis.speak(utter);
  } catch {
    onDone?.();
  }
}
