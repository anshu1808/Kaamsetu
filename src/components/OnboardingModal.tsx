import { useEffect, useRef, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { CheckCircle2, Shield, Sparkles, Trash2, Wand2, X } from 'lucide-react';
import { SUPPORT_EMAIL } from '../config';
import { INDIA_CITY_DIRECTORY } from '../data/indiaLocations';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { LANGUAGES, TranslationDict } from '../i18n';
import {
  aiParseWorkerProfile,
  AssistantProfilePatch,
} from '../services/aiClient';
import {
  AccountDeletionRequest,
  BLUEPRINT_LIMITS,
  DPDP_POLICY_VERSION,
  JobCategory,
  LanguageCode,
  UserPrivateInfo,
  UserPublicProfile,
  UserRole,
} from '../types';
import { sanitizeText } from '../utils/dates';
import { saveFieldHistory } from '../utils/inputHistory';
import { AutocompleteInput } from './AutocompleteInput';
import { VoiceFormAssistantModal } from './VoiceFormAssistantModal';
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
  isFirstTimeOrIncomplete: boolean;
  onClose: () => void;
  onCancelRegistration: () => void;
  onSaved: (lang: LanguageCode, savedRole: UserRole) => void;
  onOpenLegal?: (tab: 'privacy' | 'terms') => void;
  onSignOut?: () => void;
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
  isFirstTimeOrIncomplete,
  onClose,
  onCancelRegistration,
  onSaved,
  onOpenLegal,
  onSignOut,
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
  const [dpdpConsent, setDpdpConsent] = useState<boolean>(
    Boolean(existingProfile?.dpdpConsentAccepted) ||
      (typeof sessionStorage !== 'undefined' &&
        sessionStorage.getItem('kaamsetu_dpdp_consented') === '1')
  );

  const [aiDescText, setAiDescText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [deletionRecord, setDeletionRecord] = useState<AccountDeletionRequest | null>(null);
  const [loadingDeletionStatus, setLoadingDeletionStatus] = useState(false);
  const [confirmDeletionOpen, setConfirmDeletionOpen] = useState(false);
  const [deletionReason, setDeletionReason] = useState('');
  const [submittingDeletion, setSubmittingDeletion] = useState(false);
  const [deletionError, setDeletionError] = useState<string | null>(null);
  const preAssistantProfileRef = useRef<{
    displayName: string;
    role: UserRole;
    phone: string;
    city: string;
    area: string;
    preferredCategory: JobCategory;
    skillsText: string;
  } | null>(null);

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
      setDpdpConsent(
        Boolean(existingProfile?.dpdpConsentAccepted) ||
          (typeof sessionStorage !== 'undefined' &&
            sessionStorage.getItem('kaamsetu_dpdp_consented') === '1')
      );
      setConfirmDeletionOpen(false);
      setDeletionReason('');
      setDeletionError(null);

      if (existingProfile && uid) {
        let cancelled = false;
        setLoadingDeletionStatus(true);
        getDoc(doc(db, 'deletionRequests', uid))
          .then((snap) => {
            if (cancelled) return;
            setDeletionRecord(snap.exists() ? (snap.data() as AccountDeletionRequest) : null);
          })
          .catch(() => {
            if (!cancelled) setDeletionRecord(null);
          })
          .finally(() => {
            if (!cancelled) setLoadingDeletionStatus(false);
          });
        return () => {
          cancelled = true;
        };
      } else {
        setDeletionRecord(null);
      }
    }
  }, [
    isOpen,
    uid,
    existingProfile,
    existingPrivate,
    defaultDisplayName,
    defaultPhone,
    defaultRole,
    language,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isFirstTimeOrIncomplete) {
          onCancelRegistration();
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isFirstTimeOrIncomplete, onCancelRegistration, onClose]);

  if (!isOpen) return null;

  const handleDismiss = () => {
    if (isFirstTimeOrIncomplete) {
      onCancelRegistration();
    } else {
      onClose();
    }
  };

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

  const handleApplyAssistantPatch = (patch: AssistantProfilePatch) => {
    if (patch.displayName) setDisplayName(patch.displayName);
    if (patch.role) setRole(patch.role);
    if (patch.phone) setPhone(patch.phone);
    if (patch.city) setCity(patch.city);
    if (patch.area) setArea(patch.area);
    if (patch.preferredCategory) setPreferredCategory(patch.preferredCategory);
    if (patch.skills && patch.skills.length > 0) {
      setSkillsText(patch.skills.join(', '));
    }
  };

  const handleCancelAndEraseAssistant = () => {
    const snap = preAssistantProfileRef.current;
    if (snap) {
      setDisplayName(snap.displayName);
      setRole(snap.role);
      setPhone(snap.phone);
      setCity(snap.city);
      setArea(snap.area);
      setPreferredCategory(snap.preferredCategory);
      setSkillsText(snap.skillsText);
      preAssistantProfileRef.current = null;
    }
  };

  const handleSubmitDeletionRequest = async () => {
    if (!existingProfile || submittingDeletion || deletionRecord) return;
    setDeletionError(null);
    setSubmittingDeletion(true);
    const cleanReason = sanitizeText(deletionReason, BLUEPRINT_LIMITS.DELETION_REASON_MAX);
    const deletionPath = `deletionRequests/${uid}`;
    const payload: AccountDeletionRequest = {
      uid,
      role: existingProfile.role,
      status: 'requested',
      ...(cleanReason ? { reason: cleanReason } : {}),
      requestedAt: serverTimestamp(),
    };
    try {
      try {
        await setDoc(doc(db, 'deletionRequests', uid), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, deletionPath);
      }
      setDeletionRecord({
        uid,
        role: existingProfile.role,
        status: 'requested',
        ...(cleanReason ? { reason: cleanReason } : {}),
      });
      setConfirmDeletionOpen(false);
      setDeletionReason('');
    } catch (err: unknown) {
      setDeletionError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmittingDeletion(false);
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
    if (cleanPhone.replace(/\D/g, '').length < 7) {
      setErrorMsg(t.completePhoneRequiredErr);
      return;
    }
    if (!dpdpConsent) {
      setErrorMsg(t.dpdpConsentRequiredErr);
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
        dpdpConsentAccepted: true,
        dpdpConsentVersion: DPDP_POLICY_VERSION,
        dpdpConsentAt: existingProfile?.dpdpConsentAt || serverTimestamp(),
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

      saveFieldHistory('user_name', cleanName);
      saveFieldHistory('city', cleanCity);
      if (cleanArea) saveFieldHistory('area', cleanArea);
      saveFieldHistory('contact_phone', cleanPhone);
      if (skillsText.trim()) saveFieldHistory('skills', skillsText.trim());

      onSaved(preferredLanguage, role);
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
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {isFirstTimeOrIncomplete ? t.firstTimeRegTitle : t.profileTitle}
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              {isFirstTimeOrIncomplete
                ? t.firstTimeRegSub
                : `${t.roleWorkerLabel} / ${t.roleShopperLabel}`}
            </p>
            {defaultEmail && (
              <p className="text-xs font-medium text-teal-800 mt-1">{defaultEmail}</p>
            )}
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label={t.cancel}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            preAssistantProfileRef.current = {
              displayName,
              role,
              phone,
              city,
              area,
              preferredCategory,
              skillsText,
            };
            setAssistantOpen(true);
          }}
          className="w-full min-h-[44px] mb-4 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors"
        >
          <Sparkles className="w-4 h-4 text-teal-400 shrink-0" />
          <span>{t.openVoiceAssistantBtn}</span>
        </button>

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
                  disabled={aiBusy || aiDescText.trim().length < 2}
                  onClick={handleAiExtractProfile}
                  className="min-h-[44px] flex-1 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors"
                >
                  {aiBusy ? t.aiFillingBtn : t.aiExtractProfileBtn}
                </button>
              </div>
              {aiError && (
                <p className="text-xs text-red-700">
                  {aiError} {t.aiManualFallbackNote}
                </p>
              )}
            </div>
          )}

          <label className="block">
            <span className="text-xs font-medium text-slate-700">{t.yourName}</span>
            <AutocompleteInput
              historyKey="user_name"
              required
              maxLength={BLUEPRINT_LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={setDisplayName}
              recentLabel={t.recentUsedLabel}
              className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">{t.cityDropdownLabel}</span>
              <select
                value={
                  INDIA_CITY_DIRECTORY.find(
                    (c) => c.city.toLowerCase() === city.trim().toLowerCase()
                  )?.city || ''
                }
                onChange={(e) => {
                  const chosen = INDIA_CITY_DIRECTORY.find((c) => c.city === e.target.value);
                  if (chosen) {
                    setCity(chosen.city);
                    if (chosen.localities[0]) {
                      setArea(chosen.localities[0].name);
                    }
                  }
                }}
                className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="">{t.selectCityOption}</option>
                {INDIA_CITY_DIRECTORY.map((c) => (
                  <option key={c.city} value={c.city}>
                    {c.city} ({c.state})
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">{t.localityDropdownLabel}</span>
              <select
                disabled={
                  !INDIA_CITY_DIRECTORY.some(
                    (c) => c.city.toLowerCase() === city.trim().toLowerCase()
                  )
                }
                value={
                  INDIA_CITY_DIRECTORY.find(
                    (c) => c.city.toLowerCase() === city.trim().toLowerCase()
                  )?.localities.some((l) => l.name === area)
                    ? area
                    : ''
                }
                onChange={(e) => {
                  if (e.target.value) setArea(e.target.value);
                }}
                className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="">{t.selectLocalityOption}</option>
                {(
                  INDIA_CITY_DIRECTORY.find(
                    (c) => c.city.toLowerCase() === city.trim().toLowerCase()
                  )?.localities || []
                ).map((loc) => (
                  <option key={loc.name} value={loc.name}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">{t.cityField}</span>
              <AutocompleteInput
                historyKey="city"
                required
                maxLength={BLUEPRINT_LIMITS.CITY_MAX}
                value={city}
                onChange={setCity}
                extraSuggestions={INDIA_CITY_DIRECTORY.map((c) => c.city)}
                recentLabel={t.recentUsedLabel}
                placeholder={t.cityPlaceholder}
                className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">{t.areaField}</span>
              <AutocompleteInput
                historyKey="area"
                maxLength={BLUEPRINT_LIMITS.AREA_MAX}
                value={area}
                onChange={setArea}
                recentLabel={t.recentUsedLabel}
                placeholder={t.areaPlaceholder}
                className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">{t.yourPhone} *</span>
            <AutocompleteInput
              historyKey="contact_phone"
              type="tel"
              required
              minLength={7}
              maxLength={BLUEPRINT_LIMITS.PHONE_MAX}
              value={phone}
              onChange={setPhone}
              recentLabel={t.recentUsedLabel}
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
                <AutocompleteInput
                  historyKey="skills"
                  value={skillsText}
                  onChange={setSkillsText}
                  recentLabel={t.recentUsedLabel}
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

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={dpdpConsent}
                onChange={(e) => setDpdpConsent(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-teal-700 rounded shrink-0"
              />
              <span className="leading-relaxed">{t.dpdpConsentCheckbox}</span>
            </label>
            <div className="flex flex-wrap items-center gap-3 pl-6 text-xs">
              {onOpenLegal && (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('privacy')}
                    className="font-semibold text-teal-700 hover:text-teal-800 underline"
                  >
                    {t.privacyPolicyLink}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('terms')}
                    className="font-semibold text-teal-700 hover:text-teal-800 underline"
                  >
                    {t.termsOfUseLink}
                  </button>
                </>
              )}
              {existingProfile?.dpdpConsentAccepted && (
                <span className="text-emerald-700 font-medium">
                  · {t.dpdpConsentedStatus}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600 pt-1">
            <Shield className="w-4 h-4 text-teal-700 shrink-0" />
            <span>Private email & phone are isolated in your owner-only vault.</span>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleDismiss}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              {isFirstTimeOrIncomplete ? t.cancelRegistrationBtn : t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              {saving ? '...' : t.saveProfileBtn}
            </button>
          </div>
        </form>

        {existingProfile && !loadingDeletionStatus && (
          <div className="mt-6 pt-5 border-t border-slate-200 space-y-3">
            {deletionRecord ? (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-2">
                <div className="flex items-center gap-2 font-bold text-amber-900">
                  <CheckCircle2 className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    {deletionRecord.status === 'completed'
                      ? t.deletionCompletedBadge
                      : t.deletionRequestedBadge}
                  </span>
                </div>
                <p className="leading-relaxed">
                  {t.deletionRequestedDesc.replace('{email}', SUPPORT_EMAIL)}
                </p>
                {deletionRecord.reason && (
                  <p className="text-amber-900">
                    <span className="font-semibold">{t.deletionReasonLabel}:</span>{' '}
                    {deletionRecord.reason}
                  </p>
                )}
                {onSignOut && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSignOut();
                    }}
                    className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-amber-950 bg-white hover:bg-amber-100 border border-amber-300 rounded-lg transition-colors"
                  >
                    {t.deletionSignOutBtn}
                  </button>
                )}
              </div>
            ) : confirmDeletionOpen ? (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 space-y-3">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-red-900">
                    {t.requestDeletionTitle}
                  </h3>
                  <p className="text-xs text-red-800 mt-1 leading-relaxed">
                    {t.requestDeletionConfirmSub}
                  </p>
                </div>
                <label className="block">
                  <span className="text-[11px] font-semibold text-red-900">
                    {t.deletionReasonLabel}
                  </span>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.DELETION_REASON_MAX}
                    value={deletionReason}
                    onChange={(e) => setDeletionReason(e.target.value)}
                    placeholder={t.deletionReasonPlaceholder}
                    className="mt-1 w-full px-3 py-2 text-xs bg-white border border-red-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </label>
                {deletionError && <p className="text-xs text-red-800 font-medium">{deletionError}</p>}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={submittingDeletion}
                    onClick={handleSubmitDeletionRequest}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.confirmDeletionBtn}</span>
                  </button>
                  <button
                    type="button"
                    disabled={submittingDeletion}
                    onClick={() => {
                      setConfirmDeletionOpen(false);
                      setDeletionReason('');
                      setDeletionError(null);
                    }}
                    className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors"
                  >
                    {t.cancel}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmDeletionOpen(true)}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.requestDeletionBtn}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <VoiceFormAssistantModal
        isOpen={assistantOpen}
        mode="profile"
        language={preferredLanguage}
        currentDraft={{
          displayName,
          role,
          phone,
          city,
          area,
          preferredCategory,
          skills: skillsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }}
        t={t}
        onClose={() => setAssistantOpen(false)}
        onApplyProfilePatch={handleApplyAssistantPatch}
        onCancelAndErase={handleCancelAndEraseAssistant}
      />
    </div>
  );
}
