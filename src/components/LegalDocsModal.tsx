import { useEffect } from 'react';
import { FileText, ShieldCheck, X } from 'lucide-react';
import { SUPPORT_EMAIL } from '../config';
import { TranslationDict } from '../i18n';

export type LegalTab = 'privacy' | 'terms';

interface LegalDocsModalProps {
  isOpen: boolean;
  activeTab: LegalTab;
  t: TranslationDict;
  onChangeTab: (tab: LegalTab) => void;
  onClose: () => void;
}

export function LegalDocsModal({
  isOpen,
  activeTab,
  t,
  onChangeTab,
  onClose,
}: LegalDocsModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sections =
    activeTab === 'privacy' ? t.legalPrivacySections : t.legalTermsSections;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto space-y-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeTab === 'privacy' ? (
              <ShieldCheck className="w-6 h-6 text-teal-700 shrink-0" />
            ) : (
              <FileText className="w-6 h-6 text-teal-700 shrink-0" />
            )}
            <h2 id="legal-modal-title" className="text-xl font-bold text-slate-900">
              {activeTab === 'privacy' ? t.legalPrivacyTitle : t.legalTermsTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => onChangeTab('privacy')}
            className={`min-h-[44px] flex-1 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
              activeTab === 'privacy'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.privacyPolicyLink}
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('terms')}
            className={`min-h-[44px] flex-1 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
              activeTab === 'terms'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.termsOfUseLink}
          </button>
        </div>

        <div className="space-y-4">
          {sections.map((sec) => (
            <section
              key={sec.heading}
              className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
            >
              <h3 className="text-sm font-bold text-slate-900">{sec.heading}</h3>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{sec.body}</p>
            </section>
          ))}
        </div>

        <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-900">
          {t.grievanceNote.replace('{email}', SUPPORT_EMAIL)}
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors"
          >
            {t.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
