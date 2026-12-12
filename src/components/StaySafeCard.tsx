import { ShieldCheck } from 'lucide-react';
import { TranslationDict } from '../i18n';

interface StaySafeCardProps {
  t: TranslationDict;
  compact?: boolean;
}

export function StaySafeCard({ t, compact = false }: StaySafeCardProps) {
  const tips = [
    t.staySafeBullet1,
    t.staySafeBullet2,
    t.staySafeBullet3,
    t.staySafeBullet4,
  ];

  return (
    <section
      aria-label={t.staySafeTitle}
      className={`rounded-xl bg-teal-50/75 border border-teal-200 ${
        compact ? 'p-3.5 space-y-2' : 'p-4 sm:p-5 space-y-2.5'
      }`}
    >
      <div className="flex items-center gap-2 text-teal-900">
        <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
        <h3 className="text-xs sm:text-sm font-bold">{t.staySafeTitle}</h3>
      </div>
      <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed pl-1">
        {tips.map((tip) => (
          <li key={tip} className="flex items-start gap-2">
            <span className="text-teal-700 font-bold leading-4 shrink-0" aria-hidden="true">
              •
            </span>
            <span>{tip}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
