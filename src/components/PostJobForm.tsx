import { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { Phone, ShieldCheck } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { TranslationDict } from '../i18n';
import {
  BLUEPRINT_LIMITS,
  JobCategory,
  ScheduleType,
  UserPublicProfile,
  WageType,
} from '../types';
import {
  formatLocalYyyyMmDd,
  formatReadableDate,
  resolveScheduleDate,
  sanitizeText,
} from '../utils/dates';

interface PostJobFormProps {
  profile: UserPublicProfile;
  defaultPhone: string;
  t: TranslationDict;
  onPublished: () => void;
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

const WAGE_TYPES: WageType[] = ['daily', 'hourly', 'monthly', 'festival'];
const SCHEDULES: ScheduleType[] = ['today', 'tomorrow', 'day_after', 'specific_date'];

export function PostJobForm({
  profile,
  defaultPhone,
  t,
  onPublished,
}: PostJobFormProps) {
  const [title, setTitle] = useState('');
  const [shopName, setShopName] = useState('');
  const [category, setCategory] = useState<JobCategory>('shop_helper');
  const [wageAmount, setWageAmount] = useState('700');
  const [wageType, setWageType] = useState<WageType>('daily');
  const [scheduleType, setScheduleType] = useState<ScheduleType>('today');
  const [customDate, setCustomDate] = useState(formatLocalYyyyMmDd(3));
  const [shiftHours, setShiftHours] = useState('9:00 AM - 6:00 PM');
  const [city, setCity] = useState(profile.city || '');
  const [area, setArea] = useState(profile.area || '');
  const [workersNeeded, setWorkersNeeded] = useState('1');
  const [description, setDescription] = useState('');
  const [showPhone, setShowPhone] = useState(true);
  const [contactPhone, setContactPhone] = useState(defaultPhone);
  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resolvedDate = resolveScheduleDate(scheduleType, customDate);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanTitle = sanitizeText(title, BLUEPRINT_LIMITS.JOB_TITLE_MAX);
    const cleanShop = sanitizeText(shopName, BLUEPRINT_LIMITS.SHOP_NAME_MAX);
    const cleanDesc = sanitizeText(description, BLUEPRINT_LIMITS.JOB_DESC_MAX);
    const cleanShift = sanitizeText(shiftHours, BLUEPRINT_LIMITS.SHIFT_HOURS_MAX);
    const cleanCity = sanitizeText(city, BLUEPRINT_LIMITS.CITY_MAX);
    const cleanArea = sanitizeText(area, BLUEPRINT_LIMITS.AREA_MAX);
    const cleanPhone = showPhone
      ? sanitizeText(contactPhone, BLUEPRINT_LIMITS.PHONE_MAX)
      : '';

    const parsedWage = Number(wageAmount);
    const parsedWorkers = parseInt(workersNeeded, 10);

    if (cleanTitle.length < BLUEPRINT_LIMITS.JOB_TITLE_MIN) {
      setErrorMsg('Job title must be at least 3 characters.');
      return;
    }
    if (cleanDesc.length < BLUEPRINT_LIMITS.JOB_DESC_MIN) {
      setErrorMsg('Please write at least 10 characters describing the work.');
      return;
    }
    if (!Number.isFinite(parsedWage) || parsedWage <= 0 || parsedWage > BLUEPRINT_LIMITS.WAGE_MAX) {
      setErrorMsg('Enter a valid wage amount greater than 0.');
      return;
    }
    if (
      !Number.isInteger(parsedWorkers) ||
      parsedWorkers < 1 ||
      parsedWorkers > BLUEPRINT_LIMITS.WORKERS_NEEDED_MAX
    ) {
      setErrorMsg('Workers needed must be between 1 and 50.');
      return;
    }
    if (cleanCity.length < 2 || cleanArea.length < 2) {
      setErrorMsg('Please enter both city and local market/area.');
      return;
    }
    if (showPhone && cleanPhone.length < BLUEPRINT_LIMITS.PHONE_MIN_WHEN_SHOWN) {
      setErrorMsg('Enter a valid contact phone number, or switch off phone sharing to use Chat only.');
      return;
    }

    setPublishing(true);
    try {
      const path = 'jobs';
      try {
        await addDoc(collection(db, path), {
          employerId: profile.uid,
          employerName: sanitizeText(profile.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
          shopName: cleanShop,
          title: cleanTitle,
          description: cleanDesc,
          category,
          wageAmount: parsedWage,
          wageType,
          scheduleType,
          workDate: resolvedDate,
          shiftHours: cleanShift,
          city: cleanCity,
          area: cleanArea,
          workersNeeded: parsedWorkers,
          showPhone,
          contactPhone: cleanPhone,
          status: 'open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
      onPublished();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-slate-900">{t.postJobTitle}</h2>
        <p className="text-sm text-slate-600 mt-1">{t.postJobSubtitle}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-semibold text-slate-700">{t.jobTitleField}</span>
            <input
              type="text"
              required
              minLength={BLUEPRINT_LIMITS.JOB_TITLE_MIN}
              maxLength={BLUEPRINT_LIMITS.JOB_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.jobTitlePlaceholder}
              className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">{t.shopNameField}</span>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.SHOP_NAME_MAX}
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder={t.shopNamePlaceholder}
              className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>
        </div>

        {/* Schedule Selector */}
        <div>
          <span className="block text-xs font-semibold text-slate-700 mb-2">
            {t.scheduleField}
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {SCHEDULES.map((sched) => (
              <button
                key={sched}
                type="button"
                onClick={() => setScheduleType(sched)}
                className={`min-h-[44px] px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                  scheduleType === sched
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {t.schedules[sched]}
              </button>
            ))}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span>
              {t.dateLabel}:{' '}
              <strong className="font-mono-num text-slate-900">
                {formatReadableDate(resolvedDate)}
              </strong>
            </span>
            {scheduleType === 'specific_date' && (
              <input
                type="date"
                required
                min={formatLocalYyyyMmDd(0)}
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            )}
          </div>
        </div>

        {/* Wage & Category */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block">
            <span className="text-xs font-semibold text-slate-700">{t.wageAmountField}</span>
            <input
              type="number"
              required
              min={1}
              max={BLUEPRINT_LIMITS.WAGE_MAX}
              value={wageAmount}
              onChange={(e) => setWageAmount(e.target.value)}
              className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 font-mono-num"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">{t.wageTypeField}</span>
            <select
              value={wageType}
              onChange={(e) => setWageType(e.target.value as WageType)}
              className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {WAGE_TYPES.map((wt) => (
                <option key={wt} value={wt}>
                  {t.wageTypes[wt]}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">{t.categoryField}</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as JobCategory)}
              className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {t.categories[cat]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Shift & Workers Needed */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-semibold text-slate-700">{t.shiftHoursField}</span>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.SHIFT_HOURS_MAX}
              value={shiftHours}
              onChange={(e) => setShiftHours(e.target.value)}
              placeholder={t.shiftHoursPlaceholder}
              className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">{t.workersCountField}</span>
            <input
              type="number"
              required
              min={1}
              max={BLUEPRINT_LIMITS.WORKERS_NEEDED_MAX}
              value={workersNeeded}
              onChange={(e) => setWorkersNeeded(e.target.value)}
              className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 font-mono-num"
            />
          </label>
        </div>

        {/* Location */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-semibold text-slate-700">{t.cityField}</span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={BLUEPRINT_LIMITS.CITY_MAX}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder={t.cityPlaceholder}
              className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">{t.areaField}</span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={BLUEPRINT_LIMITS.AREA_MAX}
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder={t.areaPlaceholder}
              className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>
        </div>

        {/* Description */}
        <label className="block">
          <span className="text-xs font-semibold text-slate-700">{t.descriptionField}</span>
          <textarea
            rows={4}
            required
            minLength={BLUEPRINT_LIMITS.JOB_DESC_MIN}
            maxLength={BLUEPRINT_LIMITS.JOB_DESC_MAX}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t.descriptionPlaceholder}
            className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </label>

        {/* Phone Call Sharing Control */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={showPhone}
              onChange={(e) => setShowPhone(e.target.checked)}
              className="mt-1 w-4 h-4 accent-teal-700 rounded"
            />
            <span className="text-sm font-medium text-slate-800">{t.showPhoneToggle}</span>
          </label>

          {showPhone && (
            <label className="block">
              <span className="text-xs font-medium text-slate-700">{t.contactPhoneField}</span>
              <div className="relative mt-1">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  required={showPhone}
                  maxLength={BLUEPRINT_LIMITS.PHONE_MAX}
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 font-mono-num"
                />
              </div>
            </label>
          )}
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
            <span>{t.verifiedSecurityNote}</span>
          </div>
          <button
            type="submit"
            disabled={publishing}
            className="min-h-[48px] px-6 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            {publishing ? t.publishing : t.publishJobBtn}
          </button>
        </div>
      </form>
    </div>
  );
}
