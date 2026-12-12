import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { TranslationDict } from '../i18n';

interface NeverPayBannerProps {
  t: TranslationDict;
  compact?: boolean;
  onOpenSafetyRules?: () => void;
}

export function NeverPayBanner({
  t,
  compact = false,
  onOpenSafetyRules,
}: NeverPayBannerProps) {
  return (
    <div
      role="note"
      className={`bg-amber-50 border border-amber-300 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        compact ? 'p-3.5 text-xs' : 'p-4 sm:px-5 sm:py-4 text-xs sm:text-sm'
      }`}
    >
      <div className="flex items-start gap-2.5 text-amber-950 min-w-0">
        <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="min-w-0 space-y-0.5">
          <div className="font-bold text-amber-950">{t.neverPayBannerTitle}</div>
          <p className="text-amber-900 leading-snug">{t.neverPayBannerSub}</p>
        </div>
      </div>

      {onOpenSafetyRules && (
        <button
          type="button"
          onClick={onOpenSafetyRules}
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-950 bg-white hover:bg-amber-100 border border-amber-300 rounded-xl transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
          <span>{t.safetyRulesBtn}</span>
        </button>
      )}
    </div>
  );
}
