import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square } from 'lucide-react';
import { LANGUAGES, TranslationDict } from '../i18n';
import { aiTranscribeAudio } from '../services/aiClient';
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

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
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

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Could not read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

import { stopSpeechPlayback } from '../utils/speechPlayer';

let serverTranscribeDisabled = false;

export function VoiceMicButton({
  language,
  t,
  onTranscript,
  onUnsupported,
}: VoiceMicButtonProps) {
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timeoutRef = useRef<number | null>(null);

  const cleanupStream = () => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore
        }
      }
      cleanupStream();
    };
  }, []);

  const getSpeechRecognitionCtor = (): SpeechRecognitionCtor | undefined => {
    if (typeof window === 'undefined') return undefined;
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    return win.SpeechRecognition || win.webkitSpeechRecognition;
  };

  const startBrowserSpeechRecognition = (): boolean => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return false;

    try {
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

      rec.onerror = (errEvent: SpeechRecognitionErrorEventLike) => {
        setListening(false);
        const code = errEvent?.error || '';
        if (
          code === 'not-allowed' ||
          code === 'service-not-allowed' ||
          code === 'audio-capture' ||
          code === 'network'
        ) {
          onUnsupported?.(t.micBlockedTestingHint);
        } else if (code !== 'aborted') {
          onUnsupported?.(t.aiSpeechUnsupported);
        }
      };

      rec.onend = () => {
        setListening(false);
      };

      recognitionRef.current = rec;
      setListening(true);
      rec.start();
      return true;
    } catch {
      setListening(false);
      return false;
    }
  };

  const startMediaRecorder = async (): Promise<boolean> => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        const capturedMime = recorder.mimeType || preferredMime || 'audio/webm';
        const audioBlob = new Blob(chunksRef.current, { type: capturedMime });
        cleanupStream();
        setListening(false);

        if (audioBlob.size < 200) {
          onUnsupported?.(t.aiSpeechUnsupported);
          return;
        }

        setTranscribing(true);
        try {
          const base64 = await blobToBase64(audioBlob);
          const res = await aiTranscribeAudio({
            audioBase64: base64,
            mimeType: capturedMime,
            language,
          });
          if (res.text?.trim()) {
            onTranscript(res.text.trim());
          } else {
            onUnsupported?.(t.aiSpeechUnsupported);
          }
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : t.micBlockedTestingHint;
          const lower = errMsg.toLowerCase();
          const hasBrowserRec = Boolean(getSpeechRecognitionCtor());
          if (
            hasBrowserRec &&
            (lower.includes('credit') ||
              lower.includes('api key') ||
              lower.includes('502') ||
              lower.includes('503') ||
              lower.includes('402') ||
              lower.includes('403') ||
              lower.includes('quota'))
          ) {
            serverTranscribeDisabled = true;
            onUnsupported?.(`${errMsg} — ${t.micBrowserFallbackHint}`);
          } else {
            onUnsupported?.(errMsg);
          }
        } finally {
          setTranscribing(false);
        }
      };

      recorderRef.current = recorder;
      setListening(true);
      recorder.start(250);
      // Auto-stop after 14s so uploads remain lightweight and fast
      timeoutRef.current = window.setTimeout(() => {
        if (recorderRef.current && recorderRef.current.state === 'recording') {
          recorderRef.current.stop();
        }
      }, 14000);
      return true;
    } catch {
      cleanupStream();
      setListening(false);
      return false;
    }
  };

  const toggleListening = async () => {
    if (transcribing) return;

    if (listening) {
      if (recorderRef.current && recorderRef.current.state === 'recording') {
        recorderRef.current.stop();
        return;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
        setListening(false);
        return;
      }
    }

    stopSpeechPlayback();

    if (serverTranscribeDisabled && startBrowserSpeechRecognition()) {
      return;
    }

    // Prefer MediaRecorder + Gemini server-side transcription first because it supports all 5 Indian languages reliably.
    const startedRecorder = await startMediaRecorder();
    if (startedRecorder) return;

    if (!startBrowserSpeechRecognition()) {
      onUnsupported?.(t.micBlockedTestingHint);
    }
  };

  return (
    <button
      type="button"
      disabled={transcribing}
      onClick={toggleListening}
      className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
        listening
          ? 'bg-red-600 text-white border-red-600'
          : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50 disabled:opacity-60'
      }`}
    >
      {transcribing ? (
        <>
          <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-700" />
          <span>{t.assistantProcessingLabel}</span>
        </>
      ) : listening ? (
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
