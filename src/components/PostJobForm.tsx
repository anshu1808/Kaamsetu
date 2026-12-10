import { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { TranslationDict } from '../i18n';
import {
  aiGetWageHint,
  aiParseJob,
  FairWageHint,
  geocodeAddressClient,
  reverseGeocodeClient,
} from '../services/aiClient';
import {
  BLUEPRINT_LIMITS,
  JobCategory,
  LanguageCode,
  ScheduleType,
  UserPublicProfile,
  WageType,
} from '../types';
import {
  formatLocalYyyyMmDd,
  formatReadableDate,
  formatWage,
  resolveScheduleDate,
  sanitizeText,
} from '../utils/dates';
import { encodeGeohash } from '../utils/geo';
import { LocationPickerMap } from './LocationPickerMap';
import { VoiceMicButton } from './VoiceMicButton';

interface PostJobFormProps {
  profile: UserPublicProfile;
  defaultPhone: string;
  language: LanguageCode;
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
  language,
  t,
  onPublished,
}: PostJobFormProps) {
  const [aiPromptText, setAiPromptText] = useState('');
  const [aiFilling, setAiFilling] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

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

  // Location Picker state (required for new jobs)
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [geohash, setGeohash] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [addressQuery, setAddressQuery] = useState('');
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [wageHint, setWageHint] = useState<FairWageHint | null>(null);
  const [checkingWage, setCheckingWage] = useState(false);
  const [wageHintError, setWageHintError] = useState<string | null>(null);

  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resolvedDate = resolveScheduleDate(scheduleType, customDate);

  const applyCoordinates = async (
    nextLat: number,
    nextLng: number,
    knownLabel?: string
  ) => {
    setLocationError(null);
    setLat(nextLat);
    setLng(nextLng);
    setGeohash(encodeGeohash(nextLat, nextLng));

    if (knownLabel) {
      setLocationLabel(sanitizeText(knownLabel, BLUEPRINT_LIMITS.LOCATION_LABEL_MAX));
      return;
    }

    setLocationLabel(`${nextLat.toFixed(4)}, ${nextLng.toFixed(4)}`);
    try {
      const res = await reverseGeocodeClient(nextLat, nextLng);
      if (res.label) {
        setLocationLabel(sanitizeText(res.label, BLUEPRINT_LIMITS.LOCATION_LABEL_MAX));
      }
    } catch {
      // Keep coordinate label fallback
    }
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationError(t.gpsUnavailableMsg);
      return;
    }
    setLocationError(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await applyCoordinates(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6))
        );
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        setLocationError(err.code === err.PERMISSION_DENIED ? t.gpsDeniedMsg : t.gpsUnavailableMsg);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleGeocodeAddress = async () => {
    const q = addressQuery.trim();
    if (q.length < 2) return;
    setLocationError(null);
    setLocating(true);
    try {
      const res = await geocodeAddressClient(q);
      await applyCoordinates(res.lat, res.lng, res.label);
    } catch (err: unknown) {
      setLocationError(err instanceof Error ? err.message : String(err));
    } finally {
      setLocating(false);
    }
  };

  const handleAiQuickFill = async () => {
    const text = aiPromptText.trim();
    if (!text) return;

    setAiError(null);
    setAiFilling(true);
    try {
      const parsed = await aiParseJob({
        text,
        language,
        defaultCity: city || profile.city,
        todayDate: formatLocalYyyyMmDd(0),
      });

      setTitle(parsed.title);
      setShopName(parsed.shopName);
      setDescription(parsed.description);
      setCategory(parsed.category);
      setWageAmount(String(parsed.wageAmount));
      setWageType(parsed.wageType);
      setScheduleType(parsed.scheduleType);
      if (parsed.scheduleType === 'specific_date') {
        setCustomDate(parsed.workDate);
      }
      setShiftHours(parsed.shiftHours);
      if (parsed.city) setCity(parsed.city);
      if (parsed.area) setArea(parsed.area);
      setWorkersNeeded(String(parsed.workersNeeded));
      setWageHint(null);

      // Auto-drop pin if server auto-geocoded the extracted area/city
      if (typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
        await applyCoordinates(
          parsed.lat,
          parsed.lng,
          parsed.locationLabel || `${parsed.area}, ${parsed.city}`
        );
      }
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : String(err));
    } finally {
      setAiFilling(false);
    }
  };

  const handleCheckFairWage = async () => {
    const parsedWage = Number(wageAmount);
    if (!Number.isFinite(parsedWage) || parsedWage <= 0) {
      setWageHintError('Enter a valid wage amount first.');
      return;
    }
    setWageHintError(null);
    setCheckingWage(true);
    try {
      const hint = await aiGetWageHint({
        category,
        wageType,
        wageAmount: parsedWage,
        city: city.trim() || profile.city || 'Mumbai',
        language,
      });
      setWageHint(hint);
    } catch (err: unknown) {
      setWageHintError(err instanceof Error ? err.message : String(err));
    } finally {
      setCheckingWage(false);
    }
  };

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
    const cleanLocationLabel = sanitizeText(
      locationLabel || `${cleanArea}, ${cleanCity}`,
      BLUEPRINT_LIMITS.LOCATION_LABEL_MAX
    );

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
    if (
      lat === null ||
      lng === null ||
      geohash.length < BLUEPRINT_LIMITS.GEOHASH_MIN ||
      cleanLocationLabel.length < 2
    ) {
      setErrorMsg(t.locationRequiredErr);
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
          lat,
          lng,
          geohash,
          locationLabel: cleanLocationLabel,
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
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Voice / Text AI Quick Fill Card */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 space-y-3">
        <div>
          <h3 className="text-base font-bold flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-teal-400 shrink-0" />
            <span>{t.aiQuickFillTitle}</span>
          </h3>
          <p className="text-xs text-slate-300 mt-1">{t.aiQuickFillSub}</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={aiPromptText}
            onChange={(e) => setAiPromptText(e.target.value)}
            maxLength={600}
            placeholder={t.aiQuickFillPlaceholder}
            className="flex-1 px-3.5 py-2.5 text-sm text-slate-900 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <div className="flex items-center gap-2">
            <VoiceMicButton
              language={language}
              t={t}
              onTranscript={(spoken) =>
                setAiPromptText((prev) => (prev ? `${prev} ${spoken}` : spoken))
              }
              onUnsupported={(msg) => setAiError(msg)}
            />
            <button
              type="button"
              disabled={aiFilling || aiPromptText.trim().length < 4}
              onClick={handleAiQuickFill}
              className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-900 bg-teal-400 hover:bg-teal-300 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              {aiFilling ? t.aiFillingBtn : t.aiFillFormBtn}
            </button>
          </div>
        </div>

        {aiError && (
          <div className="p-2.5 rounded-lg bg-red-950/70 border border-red-700 text-xs text-red-100">
            {aiError}
          </div>
        )}
      </div>

      {/* Main Job Form */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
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
                onChange={(e) => {
                  setWageAmount(e.target.value);
                  setWageHint(null);
                }}
                className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 font-mono-num"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">{t.wageTypeField}</span>
              <select
                value={wageType}
                onChange={(e) => {
                  setWageType(e.target.value as WageType);
                  setWageHint(null);
                }}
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
                onChange={(e) => {
                  setCategory(e.target.value as JobCategory);
                  setWageHint(null);
                }}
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

          {/* Fair Wage Hint Row */}
          <div className="space-y-2">
            <button
              type="button"
              disabled={checkingWage}
              onClick={handleCheckFairWage}
              className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors"
            >
              <span>{checkingWage ? t.aiCheckingWageBtn : t.aiCheckWageBtn}</span>
            </button>

            {wageHint && (
              <div
                className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                  wageHint.assessment === 'low'
                    ? 'bg-amber-50 border-amber-200 text-amber-950'
                    : 'bg-teal-50/70 border-teal-200 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold">
                  {wageHint.assessment === 'low' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                  )}
                  <span>
                    {wageHint.assessment === 'low'
                      ? t.aiWageLowBadge
                      : wageHint.assessment === 'above_average'
                        ? t.aiWageHighBadge
                        : t.aiWageFairBadge}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">
                    {formatWage(wageHint.averageMin)} – {formatWage(wageHint.averageMax)}
                  </span>
                </div>
                <p>{wageHint.hintText}</p>
                {wageHint.warningText && (
                  <p className="font-medium text-amber-900">{wageHint.warningText}</p>
                )}
              </div>
            )}

            {wageHintError && <p className="text-xs text-red-700">{wageHintError}</p>}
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

          {/* City & Market Area */}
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

          {/* Work Location Section (3 Options: GPS, Draggable Map Pin, Address Search) */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{t.workLocationTitle}</h3>
                <p className="text-xs text-slate-600">{t.workLocationSub}</p>
              </div>
              <button
                type="button"
                disabled={locating}
                onClick={handleUseCurrentLocation}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Crosshair className="w-4 h-4 shrink-0" />
                <span>{locating ? t.locatingBtn : t.useMyLocationBtn}</span>
              </button>
            </div>

            {/* Option (c): Address Search & Geocode */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={addressQuery}
                  onChange={(e) => setAddressQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleGeocodeAddress();
                    }
                  }}
                  placeholder={t.searchAddressPlaceholder}
                  className="w-full pl-9 pr-3 py-2.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <button
                type="button"
                disabled={locating || addressQuery.trim().length < 2}
                onClick={handleGeocodeAddress}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {t.findOnMapBtn}
              </button>
            </div>

            {/* Option (b): Interactive Leaflet Map */}
            <LocationPickerMap
              lat={lat}
              lng={lng}
              onChange={(nextLat, nextLng) => applyCoordinates(nextLat, nextLng)}
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-700 min-w-0">
                <MapPin className="w-4 h-4 text-teal-700 shrink-0" />
                {locationLabel ? (
                  <span className="font-medium truncate">{locationLabel}</span>
                ) : (
                  <span className="text-slate-500">{t.dragPinHint}</span>
                )}
              </div>
              {lat !== null && lng !== null && (
                <span className="font-mono-num text-slate-500 whitespace-nowrap shrink-0">
                  {lat.toFixed(4)}, {lng.toFixed(4)}
                </span>
              )}
            </div>

            {locationError && (
              <p className="text-xs text-red-700">{locationError}</p>
            )}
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
    </div>
  );
}
