import { useEffect, useRef, useState } from 'react';
import { X, ShieldCheck, Mail, Phone, ArrowRight } from 'lucide-react';
import {
  auth,
  googleProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithPhoneNumber,
  RecaptchaVerifier,
  type ConfirmationResult,
} from '../firebase';
import { TranslationDict } from '../i18n';
import { UserRole } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  initialRole: UserRole;
  defaultMethod?: 'google' | 'phone' | 'email';
  prefillPhone?: string;
  reason?: string | null;
  t: TranslationDict;
  onClose: () => void;
  onSuccess: (chosenRole: UserRole) => void;
  onOpenLegal?: (tab: 'privacy' | 'terms') => void;
}

function normalizePhoneForOtp(raw?: string): string {
  const cleaned = (raw || '').replace(/[\s\-()]/g, '');
  if (!cleaned) return '+91';
  if (cleaned.startsWith('+')) return cleaned;
  if (/^[6-9]\d{9}$/.test(cleaned)) return `+91${cleaned}`;
  if (/^0[6-9]\d{9}$/.test(cleaned)) return `+91${cleaned.slice(1)}`;
  return '+91';
}

export function AuthModal({
  isOpen,
  initialRole,
  defaultMethod = 'google',
  prefillPhone,
  reason,
  t,
  onClose,
  onSuccess,
  onOpenLegal,
}: AuthModalProps) {
  const [role, setRole] = useState<UserRole>(initialRole);
  const [authMethod, setAuthMethod] = useState<'google' | 'phone' | 'email'>(defaultMethod);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isNewEmailUser, setIsNewEmailUser] = useState(false);
  const [phone, setPhone] = useState(() => normalizePhoneForOtp(prefillPhone));
  const [otp, setOtp] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [dpdpAccepted, setDpdpAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    setRole(initialRole);
  }, [initialRole]);

  useEffect(() => {
    if (isOpen) {
      setAuthMethod(defaultMethod);
      setConfirmationResult(null);
      setOtp('');
      setErrorMsg(null);
      setInfoMsg(null);
      if (prefillPhone) {
        setPhone(normalizePhoneForOtp(prefillPhone));
      }
    } else if (recaptchaRef.current) {
      recaptchaRef.current.clear();
      recaptchaRef.current = null;
    }
  }, [isOpen, defaultMethod, prefillPhone]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      if (recaptchaRef.current) {
        recaptchaRef.current.clear();
        recaptchaRef.current = null;
      }
    };
  }, []);

  if (!isOpen) return null;

  const recordDpdpConsentSession = () => {
    try {
      sessionStorage.setItem('kaamsetu_dpdp_consented', '1');
    } catch {
      // ignore storage issues
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!dpdpAccepted) {
      setErrorMsg(t.dpdpConsentRequiredErr);
      return;
    }
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      recordDpdpConsentSession();
      onSuccess(role);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!dpdpAccepted) {
      setErrorMsg(t.dpdpConsentRequiredErr);
      return;
    }
    const cleaned = phone.trim();
    if (!/^\+[1-9]\d{7,14}$/.test(cleaned)) {
      setErrorMsg('Enter phone with country code, e.g. +919876543210');
      return;
    }
    setBusy(true);
    try {
      if (!recaptchaRef.current) {
        recaptchaRef.current = new RecaptchaVerifier(auth, 'recaptcha-container', {
          size: 'invisible',
        });
      }
      const res = await signInWithPhoneNumber(auth, cleaned, recaptchaRef.current);
      setConfirmationResult(res);
      setInfoMsg('OTP sent to your phone number.');
    } catch (err: unknown) {
      if (recaptchaRef.current) {
        recaptchaRef.current.clear();
        recaptchaRef.current = null;
      }
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed' || code === 'auth/billing-not-enabled') {
        setErrorMsg(
          'Phone SMS OTP is not enabled in the Firebase Console yet. Enable "Phone" under Authentication > Sign-in method in Firebase Console, or use Instant Google Sign-In above.'
        );
      } else {
        setErrorMsg(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult) return;
    if (!dpdpAccepted) {
      setErrorMsg(t.dpdpConsentRequiredErr);
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      await confirmationResult.confirm(otp.trim());
      recordDpdpConsentSession();
      onSuccess(role);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!dpdpAccepted) {
      setErrorMsg(t.dpdpConsentRequiredErr);
      return;
    }
    setBusy(true);
    try {
      if (isNewEmailUser) {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        recordDpdpConsentSession();
        await sendEmailVerification(cred.user);
        setInfoMsg(
          'Verification email sent! Please check your inbox and verify your email before posting or applying.'
        );
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        recordDpdpConsentSession();
        if (!cred.user.emailVerified) {
          await sendEmailVerification(cred.user);
          setInfoMsg(
            'Your email is not verified yet. A fresh verification link has been sent to your email.'
          );
          setBusy(false);
          return;
        }
        onSuccess(role);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'Email/Password login is not enabled in Firebase Console yet. Enable "Email/Password" under Authentication > Sign-in method, or use Instant Google Email Login.'
        );
      } else {
        setErrorMsg(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="auth-modal-title" className="text-xl font-bold text-slate-900">
              {t.authModalTitle}
            </h2>
            <p className="text-sm text-slate-600 mt-1">{t.authModalSub}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancel}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {reason && (
          <div className="mb-5 px-3.5 py-2.5 rounded-xl bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-900">
            {reason}
          </div>
        )}

        {/* Two-Way Role Selection */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <button
            type="button"
            onClick={() => setRole('worker')}
            className={`text-left p-3.5 rounded-xl border transition-colors min-h-[44px] ${
              role === 'worker'
                ? 'border-teal-700 bg-teal-50/70 text-slate-900'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
            }`}
          >
            <div className="text-sm font-semibold">{t.iNeedWorkBtn}</div>
            <div className="text-xs text-slate-600 mt-0.5 line-clamp-2">
              {t.roleWorkerLabel}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setRole('shopper')}
            className={`text-left p-3.5 rounded-xl border transition-colors min-h-[44px] ${
              role === 'shopper'
                ? 'border-teal-700 bg-teal-50/70 text-slate-900'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
            }`}
          >
            <div className="text-sm font-semibold">{t.iOfferWorkBtn}</div>
            <div className="text-xs text-slate-600 mt-0.5 line-clamp-2">
              {t.roleShopperLabel}
            </div>
          </button>
        </div>

        {/* Method Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-5">
          <button
            type="button"
            onClick={() => {
              setAuthMethod('google');
              setErrorMsg(null);
            }}
            className={`flex-1 py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
              authMethod === 'google'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.googleTab}
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMethod('phone');
              setErrorMsg(null);
            }}
            className={`flex-1 py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
              authMethod === 'phone'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.phoneTab}
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMethod('email');
              setErrorMsg(null);
            }}
            className={`flex-1 py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
              authMethod === 'email'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.emailTab}
          </button>
        </div>

        {authMethod === 'google' && (
          <div className="space-y-4">
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleSignIn}
              className="w-full min-h-[48px] flex items-center justify-center gap-3 px-4 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-xl transition-colors"
            >
              <Mail className="w-4 h-4 shrink-0" />
              <span>{t.continueWithGoogle}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        )}

        {authMethod === 'phone' && (
          <div className="space-y-4">
            {!confirmationResult ? (
              <form onSubmit={handleSendOtp} className="space-y-3">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">
                    Phone Number (with country code)
                  </span>
                  <div className="relative mt-1">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+919876543210"
                      required
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 font-mono-num"
                    />
                  </div>
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[44px] py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
                >
                  {t.sendOtp}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">{t.enterOtp}</span>
                  <input
                    type="text"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="123456"
                    required
                    maxLength={6}
                    className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 font-mono-num"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[44px] py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
                >
                  {t.verifyOtp}
                </button>
              </form>
            )}
            <div id="recaptcha-container" />
          </div>
        )}

        {authMethod === 'email' && (
          <form onSubmit={handleEmailAuth} className="space-y-3">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">{t.emailAddress}</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                required
                className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">{t.password}</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
                className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[44px] py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              {isNewEmailUser ? t.createAccountBtn : t.signInEmailBtn}
            </button>
            <button
              type="button"
              onClick={() => setIsNewEmailUser((prev) => !prev)}
              className="w-full text-xs font-medium text-teal-700 hover:text-teal-800 py-1.5"
            >
              {isNewEmailUser
                ? 'Already have an account? Sign In'
                : 'New user? Create an email account'}
            </button>
          </form>
        )}

        <div className="mt-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={dpdpAccepted}
              onChange={(e) => {
                setDpdpAccepted(e.target.checked);
                if (e.target.checked && errorMsg === t.dpdpConsentRequiredErr) {
                  setErrorMsg(null);
                }
              }}
              className="w-4 h-4 mt-0.5 accent-teal-700 rounded shrink-0"
            />
            <span className="leading-relaxed">{t.dpdpConsentCheckbox}</span>
          </label>
          {onOpenLegal && (
            <div className="flex flex-wrap items-center gap-3 pl-6 text-xs">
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
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {errorMsg}
          </div>
        )}
        {infoMsg && (
          <div className="mt-4 p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900">
            {infoMsg}
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
            <span>{t.verifiedSecurityNote}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {t.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}
