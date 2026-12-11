import { useState } from 'react';
import { Download, RefreshCw, WifiOff, X } from 'lucide-react';
import { TranslationDict } from '../i18n';
import { usePWAInstall } from '../hooks/usePWA';

export function PWAInstallButton({ t }: { t: TranslationDict }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{t.installAppBtn}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>{t.installAppBtn}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 border border-slate-200 shadow-xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-bold text-slate-900">
                  {t.installIosTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={t.closeBtn}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-500 hover:bg-slate-100 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                {t.installIosSteps}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="min-h-[44px] w-full rounded-xl bg-teal-700 hover:bg-teal-800 text-sm font-semibold text-white transition-colors"
              >
                {t.closeBtn}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineBanner({ t }: { t: TranslationDict }) {
  return (
    <div
      role="status"
      className="bg-amber-100 border-b border-amber-300 text-amber-950"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center gap-2 text-xs sm:text-sm font-medium">
        <WifiOff className="w-4 h-4 text-amber-800 shrink-0" />
        <span>{t.offlineBannerText}</span>
      </div>
    </div>
  );
}

export function PWAUpdatePrompt({
  t,
  onRefresh,
  onDismiss,
}: {
  t: TranslationDict;
  onRefresh: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      role="alert"
      className="fixed bottom-16 md:bottom-5 left-4 right-4 sm:left-auto sm:max-w-md z-50 bg-slate-900 text-white border border-slate-700 rounded-2xl px-4 py-3 shadow-xl flex items-center justify-between gap-3"
    >
      <button
        type="button"
        onClick={onRefresh}
        className="flex items-center gap-2.5 text-left min-h-[40px] flex-1"
      >
        <RefreshCw className="w-4 h-4 text-teal-400 shrink-0" />
        <span className="text-xs sm:text-sm font-medium leading-snug">
          {t.updateAvailableMsg}
        </span>
      </button>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onRefresh}
          className="min-h-[36px] px-3 py-1.5 text-xs font-semibold bg-teal-400 hover:bg-teal-300 text-slate-900 rounded-lg whitespace-nowrap"
        >
          {t.refreshNowBtn}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t.dismissBtn}
          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-300 hover:text-white rounded-lg"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
