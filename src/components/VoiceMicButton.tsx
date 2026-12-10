import { useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { LANGUAGES, TranslationDict } from '../i18n';
import { LanguageCode } from '../types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

interface VoiceMicButtonProps {
  language: LanguageCode;
  t: TranslationDict;
  onTranscript: (text: string) => void;
  onUnsupported?: (message: string) => void;
}

export function VoiceMicButton({
  language,
  t,
  onTranscript,
  onUnsupported,
}: VoiceMicButtonProps) {
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const toggleListening = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!Ctor) {
      onUnsupported?.(t.aiSpeechUnsupported);
      return;
    }

    const rec = new Ctor();
    const speechLang =
      LANGUAGES.find((l) => l.code === language)?.speechLang || 'en-IN';
    rec.lang = speechLang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onresult = (event: SpeechRecognitionEventLike) => {
      const first = event.results?.[0]?.[0]?.transcript || '';
      if (first.trim()) {
        onTranscript(first.trim());
      }
      setListening(false);
    };

    rec.onerror = () => {
      setListening(false);
    };

    rec.onend = () => {
      setListening(false);
    };

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  return (
    <button
      type="button"
      onClick={toggleListening}
      className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
        listening
          ? 'bg-red-600 text-white border-red-600'
          : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
      }`}
    >
      {listening ? (
        <>
          <Square className="w-3.5 h-3.5" />
          <span>{t.aiStopSpeakBtn}</span>
        </>
      ) : (
        <>
          <Mic className="w-3.5 h-3.5 text-teal-700" />
          <span>{t.aiSpeakBtn}</span>
        </>
      )}
    </button>
  );
}
