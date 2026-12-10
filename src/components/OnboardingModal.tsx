import { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Shield, Wand2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { LANGUAGES, TranslationDict } from '../i18n';
import { aiParseWorkerProfile } from '../services/aiClient';
import {
  BLUEPRINT_LIMITS,
  JobCategory,
  LanguageCode,
  UserPrivateInfo,
  UserPublicProfile,
  UserRole,
} from '../types';
import { sanitizeText } from '../utils/dates';
import { VoiceMicButton } from './VoiceMicButton';

interface OnboardingModalProps {
  isOpen: boolean;
  uid: string;
  defaultEmail: string;
  defaultDisplayName: string;
  defaultPhone: string;
  defaultRole: UserRole;
  existingProfile: UserPublicProfile | null;
  existingPrivate: UserPrivateInfo | null;
  language: LanguageCode;
  t: TranslationDict;
  canClose: boolean;
  onClose: () => void;
  onSaved: (lang: LanguageCode) => void;
}

const CATEGORIES: JobCategory[] = [
  'shop_helper',
  'loading',
  'delivery',
  'cleaning',
  'festival_staff',
  'sales',
  'packaging',
  'kitchen',
  'security',
  'other',
];

export function OnboardingModal({
  isOpen,
  uid,
  defaultEmail,
  defaultDisplayName,
  defaultPhone,
  defaultRole,
  existingProfile,
  existingPrivate,
  language,
  t,
  canClose,
  onClose,
  onSaved,
}: OnboardingModalProps) {
  const [displayName, setDisplayName] = useState(
    existingProfile?.displayName || defaultDisplayName || ''
  );
  const [role, setRole] = useState<UserRole>(existingProfile?.role || defaultRole);
  const [city, setCity] = useState(existingProfile?.city || '');
  const [area, setArea] = useState(existingProfile?.area || '');
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>(
    existingProfile?.preferredLanguage || language
  );
  const [phone, setPhone] = useState(existingPrivate?.phone || defaultPhone || '');
  const [skillsText, setSkillsText] = useState(
    existingProfile?.skills?.join(', ') || ''
  );
  const [preferredCategory, setPreferredCategory] = useState<JobCategory>(
    existingProfile?.preferredCategory || 'shop_helper'
  );

  const [aiDescText, setAiDescText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDisplayName(existingProfile?.displayName || defaultDisplayName || '');
      setRole(existingProfile?.role || defaultRole);
      setCity(existingProfile?.city || '');
      setArea(existingProfile?.area || '');
      setPreferredLanguage(existingProfile?.preferredLanguage || language);
      setPhone(existingPrivate?.phone || defaultPhone || '');
      setSkillsText(existingProfile?.skills?.join(', ') || '');
      setPreferredCategory(existingProfile?.preferredCategory || 'shop_helper');
    }
  }, [
    isOpen,
    existingProfile,
    existingPrivate,
    defaultDisplayName,
    defaultPhone,
    defaultRole,
    language,
  ]);

  if (!isOpen) return null;

  const handleAiExtractProfile = async () => {
    const text = aiDescText.trim();
    if (!text) return;
    setAiError(null);
    setAiBusy(true);
    try {
      const extracted = await aiParseWorkerProfile({
        text,
        language: preferredLanguage,
      });
      if (extracted.skills.length > 0) {
        setSkillsText(extracted.skills.join(', '));
      }
      if (extracted.preferredCategory) {
        setPreferredCategory(extracted.preferredCategory);
      }
      if (extracted.city) setCity(extracted.city);
      if (extracted.area) setArea(extracted.area);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : String(err));
    } finally {
      setAiBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = sanitizeText(displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
    const cleanCity = sanitizeText(city, BLUEPRINT_LIMITS.CITY_MAX);
    const cleanArea = sanitizeText(area, BLUEPRINT_LIMITS.AREA_MAX);
    const cleanPhone = sanitizeText(phone, BLUEPRINT_LIMITS.PHONE_MAX);
    const cleanEmail = sanitizeText(defaultEmail, BLUEPRINT_LIMITS.EMAIL_MAX);

    if (!cleanName || !cleanCity) {
      setErrorMsg('Please fill in your name and city.');
      return;
    }

    const parsedSkills = skillsText
      .split(',')
      .map((s) => sanitizeText(s, BLUEPRINT_LIMITS.SKILL_MAX_LEN))
      .filter(Boolean)
      .slice(0, BLUEPRINT_LIMITS.SKILLS_MAX_COUNT);

    setSaving(true);
    try {
      const userPath = `users/${uid}`;
      const publicPayload: Record<string, unknown> = {
        uid,
        displayName: cleanName,
        role,
        city: cleanCity,
        area: cleanArea,
        preferredLanguage,
        skills: parsedSkills,
        preferredCategory,
        updatedAt: serverTimestamp(),
      };

      if (existingProfile?.createdAt) {
        publicPayload.createdAt = existingProfile.createdAt;
      } else {
        publicPayload.createdAt = serverTimestamp();
      }

      try {
        await setDoc(doc(db, 'users', uid), publicPayload, { merge: !!existingProfile });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, userPath);
      }

      const privatePath = `users/${uid}/private/info`;
      try {
        await setDoc(
          doc(db, 'users', uid, 'private', 'info'),
          {
            uid,
            email: cleanEmail,
            phone: cleanPhone,
            updatedAt: serverTimestamp(),
          },
          { merge: !!existingPrivate }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, privatePath);
      }

      onSaved(preferredLanguage);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{t.profileTitle}</h2>
            <p className="text-xs text-slate-600 mt-1">
              {t.roleWorkerLabel} / {t.roleShopperLabel}
            </p>
          </div>
          {canClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t.cancel}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setRole('worker')}
              className={`p-3 rounded-xl border text-left transition-colors min-h-[44px] ${
                role === 'worker'
                  ? 'border-teal-700 bg-teal-50/70 text-slate-900'
                  : 'border-slate-200 text-slate-700 hover:border-slate-300'
              }`}
            >
              <div className="text-sm font-semibold">{t.iNeedWorkBtn}</div>
            </button>
            <button
              type="button"
              onClick={() => setRole('shopper')}
              className={`p-3 rounded-xl border text-left transition-colors min-h-[44px] ${
                role === 'shopper'
                  ? 'border-teal-700 bg-teal-50/70 text-slate-900'
                  : 'border-slate-200 text-slate-700 hover:border-slate-300'
              }`}
            >
              <div className="text-sm font-semibold">{t.iOfferWorkBtn}</div>
            </button>
          </div>

          {role === 'worker' && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Wand2 className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                <span>{t.aiProfileAssistTitle}</span>
              </div>
              <input
                type="text"
                value={aiDescText}
                onChange={(e) => setAiDescText(e.target.value)}
                maxLength={400}
                placeholder={t.aiProfileAssistPlaceholder}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <div className="flex items-center gap-2">
                <VoiceMicButton
                  language={preferredLanguage}
                  t={t}
                  onTranscript={(spoken) =>
                    setAiDescText((prev) => (prev ? `${prev} ${spoken}` : spoken))
                  }
                  onUnsupported={(msg) => setAiError(msg)}
                />
                <button
                  type="button"
                  disabled={aiBusy || aiDescText.trim().length < 4}
                  onClick={handleAiExtractProfile}
                  className="min-h-[44px] flex-1 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors"
                >
                  {aiBusy ? t.aiFillingBtn : t.aiExtractProfileBtn}
                </button>
              </div>
              {aiError && <p className="text-xs text-red-700">{aiError}</p>}
            </div>
          )}

          <label className="block">
            <span className="text-xs font-medium text-slate-700">{t.yourName}</span>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">{t.cityField}</span>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.CITY_MAX}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={t.cityPlaceholder}
                className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">{t.areaField}</span>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.AREA_MAX}
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder={t.areaPlaceholder}
                className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">{t.yourPhone}</span>
            <input
              type="tel"
              maxLength={BLUEPRINT_LIMITS.PHONE_MAX}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 font-mono-num"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">{t.preferredLang}</span>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as LanguageCode)}
              className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel} ({lang.label})
                </option>
              ))}
            </select>
          </label>

          {role === 'worker' && (
            <>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">
                  {t.preferredCategoryLabel}
                </span>
                <select
                  value={preferredCategory}
                  onChange={(e) => setPreferredCategory(e.target.value as JobCategory)}
                  className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {t.categories[cat]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">{t.skillsLabel}</span>
                <input
                  type="text"
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder={t.skillsPlaceholder}
                  className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </label>
            </>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center gap-2 text-xs text-slate-600 pt-1">
            <Shield className="w-4 h-4 text-teal-700 shrink-0" />
            <span>Private email & phone are isolated in your owner-only vault.</span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            {canClose && (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
              >
                {t.cancel}
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              {saving ? '...' : t.saveProfileBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
