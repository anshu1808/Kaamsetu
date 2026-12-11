import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Briefcase,
  Calendar,
  CheckCircle2,
  Crosshair,
  History,
  Loader2,
  MapPin,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { INDIA_CITY_DIRECTORY } from '../data/indiaLocations';
import {
  DAYS_DURATION_PRESETS,
  SHIFT_PRESETS,
  SUBCATEGORIES_BY_CATEGORY,
} from '../data/marketWages';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { TranslationDict } from '../i18n';
import {
  aiGetWageHint,
  aiParseJob,
  AssistantJobPatch,
  autocompletePlacesClient,
  FairWageHint,
  geocodeAddressClient,
  lookupPincodeClient,
  PlaceSuggestion,
  reverseGeocodeClient,
} from '../services/aiClient';
import {
  BLUEPRINT_LIMITS,
  JobCategory,
  LanguageCode,
  ScheduleType,
  UserPrivateInfo,
  UserPublicProfile,
  WageType,
} from '../types';
import {
  addDaysToYyyyMmDd,
  buildGoogleCalendarUrl,
  diffDaysInclusive,
  formatDateRangeLabel,
  formatLocalYyyyMmDd,
  formatReadableDate,
  formatWage,
  resolveScheduleDate,
  sanitizeText,
} from '../utils/dates';
import { encodeGeohash } from '../utils/geo';
import {
  getLastShopTemplate,
  getRecentPlaces,
  saveFieldHistory,
  saveLastShopTemplate,
  saveRecentPlace,
} from '../utils/inputHistory';
import { AutocompleteInput } from './AutocompleteInput';
import { LocationPickerMap } from './LocationPickerMap';
import { VoiceFormAssistantModal } from './VoiceFormAssistantModal';
import { VoiceMicButton } from './VoiceMicButton';

export const POST_JOB_DRAFT_KEY = 'kaamsetu_post_job_draft_v1';
const DAY_MS = 24 * 60 * 60 * 1000;
const CLOCK_BUFFER_MS = 60 * 1000;

export interface PostJobDraft {
  aiPromptText: string;
  title: string;
  shopName: string;
  category: JobCategory;
  subCategory: string;
  wageAmount: string;
  wageType: WageType;
  scheduleType: ScheduleType;
  customDate: string;
  endDate: string;
  numberOfDays: string;
  shiftHours: string;
  city: string;
  area: string;
  pincode: string;
  workersNeeded: string;
  description: string;
  showPhone: boolean;
  contactPhone: string;
  lat: number | null;
  lng: number | null;
  geohash: string;
  locationLabel: string;
  addressQuery: string;
  pendingAutoPublish?: boolean;
}

let memoryDraft: PostJobDraft | null = null;

function readDraft(): PostJobDraft | null {
  try {
    const raw = sessionStorage.getItem(POST_JOB_DRAFT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PostJobDraft;
      memoryDraft = parsed;
      return parsed;
    }
  } catch {
    // Fallback to memoryDraft
  }
  return memoryDraft;
}

function writeDraft(draft: PostJobDraft): void {
  memoryDraft = draft;
  try {
    sessionStorage.setItem(POST_JOB_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

function clearDraftStorage(): void {
  memoryDraft = null;
  try {
    sessionStorage.removeItem(POST_JOB_DRAFT_KEY);
  } catch {
    // Ignore
  }
}

export function hasPendingJobDraftPublish(): boolean {
  const draft = readDraft();
  return Boolean(draft?.pendingAutoPublish);
}

export function clearPendingJobDraftFlag(): void {
  const draft = readDraft();
  if (draft && draft.pendingAutoPublish) {
    writeDraft({ ...draft, pendingAutoPublish: false });
  }
}

function hasDraftContent(draft: PostJobDraft): boolean {
  return Boolean(
    draft.title.trim() ||
      draft.shopName.trim() ||
      draft.description.trim() ||
      draft.aiPromptText.trim() ||
      draft.lat !== null
  );
}

function toMillis(ts: unknown): number {
  if (
    ts &&
    typeof ts === 'object' &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

interface PublishedSummary {
  title: string;
  shopName: string;
  wageAmount: number;
  wageType: WageType;
  workDate: string;
  endDate?: string;
  numberOfDays?: number;
  locationLabel: string;
}

interface PostJobFormProps {
  currentUser: User | null;
  profile: UserPublicProfile | null;
  defaultPhone: string;
  language: LanguageCode;
  t: TranslationDict;
  onRequirePhonePublish: (prefillPhone: string) => void;
  onRequireAuthForAi: () => void;
  onProfileAutoCreated: (profile: UserPublicProfile, privateInfo: UserPrivateInfo) => void;
  onGoToActivity: () => void;
  onGoToBoard?: () => void;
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
const SCHEDULES: ScheduleType[] = [
  'today',
  'tomorrow',
  'day_after',
  'specific_date',
  'date_range',
];
const WORKER_COUNT_PRESETS = [1, 2, 3, 4, 5, 6, 8, 10];

export function PostJobForm({
  currentUser,
  profile,
  defaultPhone,
  language,
  t,
  onRequirePhonePublish,
  onRequireAuthForAi,
  onProfileAutoCreated,
  onGoToActivity,
  onGoToBoard,
}: PostJobFormProps) {
  const initialDraft = readDraft();
  const lastShopTemplate = useMemo(() => getLastShopTemplate(), []);

  const [aiPromptText, setAiPromptText] = useState(initialDraft?.aiPromptText ?? '');
  const [aiFilling, setAiFilling] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [title, setTitle] = useState(initialDraft?.title ?? '');
  const [shopName, setShopName] = useState(initialDraft?.shopName ?? '');
  const [category, setCategory] = useState<JobCategory>(initialDraft?.category ?? 'shop_helper');
  const [subCategory, setSubCategory] = useState(
    initialDraft?.subCategory ?? SUBCATEGORIES_BY_CATEGORY.shop_helper[0].label
  );
  const [wageAmount, setWageAmount] = useState(initialDraft?.wageAmount ?? '700');
  const [wageType, setWageType] = useState<WageType>(initialDraft?.wageType ?? 'daily');
  const [scheduleType, setScheduleType] = useState<ScheduleType>(
    initialDraft?.scheduleType ?? 'today'
  );
  const [customDate, setCustomDate] = useState(
    initialDraft?.customDate ?? formatLocalYyyyMmDd(0)
  );
  const [numberOfDays, setNumberOfDays] = useState(initialDraft?.numberOfDays ?? '1');
  const [endDate, setEndDate] = useState(
    initialDraft?.endDate ??
      addDaysToYyyyMmDd(
        initialDraft?.customDate ?? formatLocalYyyyMmDd(0),
        Math.max(0, (Number(initialDraft?.numberOfDays) || 1) - 1)
      )
  );
  const [shiftHours, setShiftHours] = useState(
    initialDraft?.shiftHours ?? '9:00 AM - 6:00 PM'
  );
  const [city, setCity] = useState(initialDraft?.city ?? profile?.city ?? '');
  const [area, setArea] = useState(initialDraft?.area ?? profile?.area ?? '');
  const [pincode, setPincode] = useState(initialDraft?.pincode ?? '');
  const [workersNeeded, setWorkersNeeded] = useState(initialDraft?.workersNeeded ?? '1');
  const [description, setDescription] = useState(initialDraft?.description ?? '');
  const [showPhone, setShowPhone] = useState(initialDraft?.showPhone ?? true);
  const [contactPhone, setContactPhone] = useState(
    initialDraft?.contactPhone ?? defaultPhone ?? ''
  );

  // Location Picker & Live Autocomplete state
  const [lat, setLat] = useState<number | null>(initialDraft?.lat ?? null);
  const [lng, setLng] = useState<number | null>(initialDraft?.lng ?? null);
  const [geohash, setGeohash] = useState(initialDraft?.geohash ?? '');
  const [locationLabel, setLocationLabel] = useState(initialDraft?.locationLabel ?? '');
  const [addressQuery, setAddressQuery] = useState(initialDraft?.addressQuery ?? '');
  const [userGpsCoords, setUserGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [placeSuggestions, setPlaceSuggestions] = useState<PlaceSuggestion[]>([]);
  const [pinLocalities, setPinLocalities] = useState<PlaceSuggestion[]>([]);
  const [customAreaMode, setCustomAreaMode] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [wageHint, setWageHint] = useState<FairWageHint | null>(null);
  const [checkingWage, setCheckingWage] = useState(false);
  const [wageHintError, setWageHintError] = useState<string | null>(null);

  const [pendingAutoPublish, setPendingAutoPublish] = useState(
    Boolean(initialDraft?.pendingAutoPublish)
  );
  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dailyUsed, setDailyUsed] = useState<number | null>(null);
  const [publishedSummary, setPublishedSummary] = useState<PublishedSummary | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);

  const autoPublishingRef = useRef(false);
  const suggestBoxRef = useRef<HTMLDivElement | null>(null);

  const resolvedStartDate = resolveScheduleDate(scheduleType, customDate);
  const parsedDays =
    scheduleType === 'date_range'
      ? Math.max(2, Math.min(BLUEPRINT_LIMITS.WORK_DAYS_MAX, parseInt(numberOfDays, 10) || 2))
      : 1;
  const resolvedEndDate =
    scheduleType === 'date_range'
      ? BLUEPRINT_LIMITS.DATE_PATTERN.test(endDate) && endDate >= resolvedStartDate
        ? endDate
        : addDaysToYyyyMmDd(resolvedStartDate, parsedDays - 1)
      : '';

  const matchedCityPreset = useMemo(
    () =>
      INDIA_CITY_DIRECTORY.find(
        (c) => c.city.toLowerCase() === city.trim().toLowerCase()
      ) || null,
    [city]
  );

  const matchedShiftPreset = useMemo(
    () => SHIFT_PRESETS.find((sp) => sp.shiftHours === shiftHours),
    [shiftHours]
  );

  // Close progressive location dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (suggestBoxRef.current && !suggestBoxRef.current.contains(e.target as Node)) {
        setSuggestionsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Progressive place autocomplete as user types
  useEffect(() => {
    const q = addressQuery.trim();
    if (q.length < 2) {
      setPlaceSuggestions([]);
      setSuggestionsLoading(false);
      return;
    }

    let cancelled = false;
    setSuggestionsLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await autocompletePlacesClient(q, city.trim(), 10, pincode.trim());
        if (!cancelled) {
          setPlaceSuggestions(res.suggestions || []);
        }
      } catch {
        if (!cancelled) {
          setPlaceSuggestions([]);
        }
      } finally {
        if (!cancelled) {
          setSuggestionsLoading(false);
        }
      }
    }, 240);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [addressQuery, city, pincode]);

  // Hydrate empty city/area/phone if profile arrives after initial mount
  useEffect(() => {
    if (!city && profile?.city) setCity(profile.city);
    if (!area && profile?.area) setArea(profile.area);
    if (!contactPhone && defaultPhone) setContactPhone(defaultPhone);
  }, [profile?.city, profile?.area, defaultPhone, city, area, contactPhone]);

  // Keep draft synced to sessionStorage & memory
  useEffect(() => {
    if (publishedSummary) return;
    writeDraft({
      aiPromptText,
      title,
      shopName,
      category,
      subCategory,
      wageAmount,
      wageType,
      scheduleType,
      customDate,
      endDate,
      numberOfDays,
      shiftHours,
      city,
      area,
      pincode,
      workersNeeded,
      description,
      showPhone,
      contactPhone,
      lat,
      lng,
      geohash,
      locationLabel,
      addressQuery,
      pendingAutoPublish,
    });
  }, [
    publishedSummary,
    aiPromptText,
    title,
    shopName,
    category,
    subCategory,
    wageAmount,
    wageType,
    scheduleType,
    customDate,
    endDate,
    numberOfDays,
    shiftHours,
    city,
    area,
    pincode,
    workersNeeded,
    description,
    showPhone,
    contactPhone,
    lat,
    lng,
    geohash,
    locationLabel,
    addressQuery,
    pendingAutoPublish,
  ]);

  // Fetch daily posting usage once when signed in
  useEffect(() => {
    if (!currentUser) {
      setDailyUsed(null);
      return;
    }
    let cancelled = false;
    getDoc(doc(db, 'users', currentUser.uid, 'rateLimits', 'jobPosts'))
      .then((snap) => {
        if (cancelled) return;
        if (!snap.exists()) {
          setDailyUsed(0);
          return;
        }
        const data = snap.data() as { windowStart?: unknown; count?: number };
        const startMs = toMillis(data.windowStart);
        const expired = startMs > 0 && Date.now() - startMs >= DAY_MS + CLOCK_BUFFER_MS;
        setDailyUsed(expired ? 0 : Number(data.count) || 0);
      })
      .catch(() => {
        // Ignore read issue until submit
      });
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  const applyCoordinates = async (
    nextLat: number,
    nextLng: number,
    knownLabel?: string,
    autoFillStructuredFields = false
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
        const cleanLabel = sanitizeText(res.label, BLUEPRINT_LIMITS.LOCATION_LABEL_MAX);
        setLocationLabel(cleanLabel);
        if (autoFillStructuredFields) {
          setAddressQuery(cleanLabel);
        }
      }
      if (autoFillStructuredFields || !city.trim()) {
        if (res.city) {
          setCity(res.city);
          setWageHint(null);
        }
      }
      if (autoFillStructuredFields || !area.trim()) {
        if (res.area) {
          setArea(res.area);
          setCustomAreaMode(false);
        }
      }
      if (autoFillStructuredFields || !pincode.trim()) {
        if (res.pincode && BLUEPRINT_LIMITS.PINCODE_PATTERN.test(res.pincode)) {
          setPincode(res.pincode);
          lookupPincodeClient(res.pincode)
            .then((pinRes) => {
              if (pinRes.suggestions.length > 0) {
                setPinLocalities(pinRes.suggestions);
              }
            })
            .catch(() => {
              // ignore optional locality enrichment
            });
        }
      }
    } catch {
      // Keep coordinate label fallback
    }
  };

  const handleSelectPlaceSuggestion = async (place: PlaceSuggestion) => {
    setSuggestionsOpen(false);
    setAddressQuery(place.fullLabel);
    if (place.city) {
      setCity(place.city);
      setWageHint(null);
    }
    if (place.area) {
      setArea(place.area);
      setCustomAreaMode(false);
    }
    if (place.pincode) {
      setPincode(place.pincode);
      lookupPincodeClient(place.pincode)
        .then((pinRes) => {
          if (pinRes.suggestions.length > 0) setPinLocalities(pinRes.suggestions);
        })
        .catch(() => {});
    }

    let finalLat = place.lat;
    let finalLng = place.lng;
    if (!finalLat || !finalLng) {
      try {
        const geo = await geocodeAddressClient(place.fullLabel);
        finalLat = geo.lat;
        finalLng = geo.lng;
      } catch {
        // leave coordinates as-is
      }
    }

    saveRecentPlace({
      id: place.id,
      primaryName: place.primaryName,
      secondaryLabel: place.secondaryLabel,
      fullLabel: place.fullLabel,
      city: place.city,
      area: place.area,
      state: place.state,
      pincode: place.pincode,
      lat: finalLat,
      lng: finalLng,
      placeType: place.source,
    });
    await applyCoordinates(finalLat, finalLng, place.fullLabel);
  };

  const handleApplyLastShopTemplate = async () => {
    if (!lastShopTemplate) return;
    if (lastShopTemplate.shopName) setShopName(lastShopTemplate.shopName);
    if (lastShopTemplate.city) setCity(lastShopTemplate.city);
    if (lastShopTemplate.area) setArea(lastShopTemplate.area);
    if (lastShopTemplate.pincode) setPincode(lastShopTemplate.pincode);
    if (lastShopTemplate.shiftHours) setShiftHours(lastShopTemplate.shiftHours);
    if (lastShopTemplate.contactPhone) {
      setShowPhone(true);
      setContactPhone(lastShopTemplate.contactPhone);
    }
    if (
      typeof lastShopTemplate.lat === 'number' &&
      typeof lastShopTemplate.lng === 'number'
    ) {
      await applyCoordinates(
        lastShopTemplate.lat,
        lastShopTemplate.lng,
        lastShopTemplate.locationLabel
      );
      setAddressQuery(lastShopTemplate.locationLabel);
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
        const gpsLat = Number(pos.coords.latitude.toFixed(6));
        const gpsLng = Number(pos.coords.longitude.toFixed(6));
        setUserGpsCoords({ lat: gpsLat, lng: gpsLng });
        await applyCoordinates(gpsLat, gpsLng, undefined, true);
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        setLocationError(
          err.code === err.PERMISSION_DENIED ? t.gpsDeniedMsg : t.gpsUnavailableMsg
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const resolveAddressString = async (
    rawQuery: string,
    overrideCityHint?: string,
    overridePinHint?: string
  ) => {
    const q = rawQuery.trim();
    if (q.length < 2) return;
    setLocationError(null);
    setLocating(true);
    setSuggestionsOpen(false);
    const activeCityHint = (overrideCityHint ?? city).trim();
    const activePinHint = (overridePinHint ?? pincode).trim();
    try {
      const auto = await autocompletePlacesClient(q, activeCityHint, 6, activePinHint);
      if (auto.suggestions.length > 0) {
        await handleSelectPlaceSuggestion(auto.suggestions[0]);
      } else {
        const res = await geocodeAddressClient(q, activeCityHint, activePinHint);
        if (res.city && !city.trim()) setCity(res.city);
        if (res.area && !area.trim()) setArea(res.area);
        if (res.pincode && !pincode.trim()) setPincode(res.pincode);
        await applyCoordinates(res.lat, res.lng, res.label);
      }
    } catch (err: unknown) {
      setLocationError(err instanceof Error ? err.message : String(err));
    } finally {
      setLocating(false);
    }
  };

  const handleGeocodeAddress = async () => {
    await resolveAddressString(addressQuery);
  };

  const handleResolveStructuredArea = async () => {
    const combined = [area.trim(), city.trim(), pincode.trim()].filter(Boolean).join(', ');
    if (combined.length < 2) return;
    setAddressQuery(combined);
    await resolveAddressString(combined, city.trim(), pincode.trim());
  };

  const handlePincodeChange = async (rawPin: string) => {
    const digitsOnly = rawPin.replace(/\D/g, '').slice(0, 6);
    setPincode(digitsOnly);
    if (!BLUEPRINT_LIMITS.PINCODE_PATTERN.test(digitsOnly)) {
      if (digitsOnly.length < 6) {
        setPinLocalities([]);
      }
      return;
    }

    setLocating(true);
    setLocationError(null);
    try {
      const res = await lookupPincodeClient(digitsOnly);
      if (res.suggestions.length > 0) {
        setPinLocalities(res.suggestions);
        setCustomAreaMode(false);
        const first = res.suggestions[0];
        if (first.city) {
          setCity(first.city);
          setWageHint(null);
        }
        if (first.area) setArea(first.area);
        setAddressQuery(first.fullLabel);
        await applyCoordinates(first.lat, first.lng, first.fullLabel);
      }
    } catch {
      // user can still enter manually or search on map
    } finally {
      setLocating(false);
    }
  };

  const handleScheduleChange = (nextSched: ScheduleType) => {
    setScheduleType(nextSched);
    setWageHint(null);
    if (nextSched === 'date_range') {
      const days = Math.max(2, parseInt(numberOfDays, 10) || 2);
      setNumberOfDays(String(days));
      const start = BLUEPRINT_LIMITS.DATE_PATTERN.test(customDate)
        ? customDate
        : formatLocalYyyyMmDd(0);
      setCustomDate(start);
      setEndDate(addDaysToYyyyMmDd(start, days - 1));
    } else if (nextSched === 'specific_date') {
      const nextCustom = BLUEPRINT_LIMITS.DATE_PATTERN.test(customDate)
        ? customDate
        : formatLocalYyyyMmDd(3);
      setCustomDate(nextCustom);
      setNumberOfDays('1');
      setEndDate(nextCustom);
    } else {
      const resolved = resolveScheduleDate(nextSched, customDate);
      setCustomDate(resolved);
      setNumberOfDays('1');
      setEndDate(resolved);
    }
  };

  const handleDaysCountChange = (nextDays: number) => {
    const safeDays = Math.max(1, Math.min(BLUEPRINT_LIMITS.WORK_DAYS_MAX, nextDays));
    setNumberOfDays(String(safeDays));
    setWageHint(null);
    if (safeDays > 1) {
      const start = resolvedStartDate;
      setCustomDate(start);
      setEndDate(addDaysToYyyyMmDd(start, safeDays - 1));
      if (scheduleType !== 'date_range') {
        setScheduleType('date_range');
      }
    } else if (scheduleType === 'date_range') {
      setScheduleType('today');
      const todayStr = formatLocalYyyyMmDd(0);
      setCustomDate(todayStr);
      setEndDate(todayStr);
    }
  };

  const handleAiQuickFill = async () => {
    const text = aiPromptText.trim();
    if (!text) return;
    if (!currentUser) {
      onRequireAuthForAi();
      return;
    }

    setAiError(null);
    setAiFilling(true);
    try {
      const parsed = await aiParseJob({
        text,
        language,
        defaultCity: city || profile?.city || '',
        todayDate: formatLocalYyyyMmDd(0),
      });

      setTitle(parsed.title);
      setShopName(parsed.shopName);
      setDescription(parsed.description);
      setCategory(parsed.category);
      if (parsed.subCategory) {
        setSubCategory(parsed.subCategory);
      } else {
        setSubCategory(SUBCATEGORIES_BY_CATEGORY[parsed.category]?.[0]?.label || '');
      }
      setWageAmount(String(parsed.wageAmount));
      setWageType(parsed.wageType);
      setScheduleType(parsed.scheduleType);
      setCustomDate(parsed.workDate);
      if (parsed.numberOfDays && parsed.numberOfDays > 1) {
        setNumberOfDays(String(parsed.numberOfDays));
        setEndDate(
          parsed.endDate || addDaysToYyyyMmDd(parsed.workDate, parsed.numberOfDays - 1)
        );
      } else {
        setNumberOfDays('1');
      }
      setShiftHours(parsed.shiftHours);
      if (parsed.city) setCity(parsed.city);
      if (parsed.area) setArea(parsed.area);
      if (parsed.pincode) setPincode(parsed.pincode);
      setWorkersNeeded(String(parsed.workersNeeded));
      setWageHint(null);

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

  const handleApplyAssistantPatch = async (patch: AssistantJobPatch) => {
    if (patch.title) setTitle(patch.title);
    if (patch.shopName) setShopName(patch.shopName);
    if (patch.description) setDescription(patch.description);
    if (patch.category) {
      setCategory(patch.category);
      if (!patch.subCategory) {
        setSubCategory(SUBCATEGORIES_BY_CATEGORY[patch.category]?.[0]?.label || '');
      }
    }
    if (patch.subCategory) setSubCategory(patch.subCategory);
    if (typeof patch.wageAmount === 'number') setWageAmount(String(patch.wageAmount));
    if (patch.wageType) setWageType(patch.wageType);
    if (patch.scheduleType) setScheduleType(patch.scheduleType);
    if (patch.workDate) setCustomDate(patch.workDate);
    if (typeof patch.numberOfDays === 'number' && patch.numberOfDays > 1) {
      setNumberOfDays(String(patch.numberOfDays));
      setScheduleType('date_range');
      const start = patch.workDate || resolvedStartDate;
      setEndDate(patch.endDate || addDaysToYyyyMmDd(start, patch.numberOfDays - 1));
    } else if (patch.endDate) {
      setEndDate(patch.endDate);
    }
    if (patch.shiftHours) setShiftHours(patch.shiftHours);
    if (patch.city) setCity(patch.city);
    if (patch.area) setArea(patch.area);
    if (patch.pincode) setPincode(patch.pincode);
    if (typeof patch.workersNeeded === 'number') {
      setWorkersNeeded(String(patch.workersNeeded));
    }
    if (patch.contactPhone) {
      setShowPhone(true);
      setContactPhone(patch.contactPhone);
    }
    setWageHint(null);

    if (typeof patch.lat === 'number' && typeof patch.lng === 'number') {
      await applyCoordinates(
        patch.lat,
        patch.lng,
        patch.locationLabel || `${patch.area || area}, ${patch.city || city}`
      );
    }
  };

  const handleCheckFairWage = async () => {
    const parsedWage = Number(wageAmount);
    if (!Number.isFinite(parsedWage) || parsedWage <= 0) {
      setWageHintError('Enter a valid wage amount first.');
      return;
    }
    if (!currentUser) {
      onRequireAuthForAi();
      return;
    }
    setWageHintError(null);
    setCheckingWage(true);
    try {
      const hint = await aiGetWageHint({
        category,
        subCategory: subCategory.trim() || undefined,
        wageType,
        wageAmount: parsedWage,
        city: city.trim() || profile?.city || 'Mumbai',
        shiftHours: shiftHours.trim() || '9:00 AM - 6:00 PM',
        numberOfDays: parsedDays,
        language,
      });
      setWageHint(hint);
    } catch (err: unknown) {
      setWageHintError(err instanceof Error ? err.message : String(err));
    } finally {
      setCheckingWage(false);
    }
  };

  const validateFormInputs = useCallback(() => {
    const cleanTitle = sanitizeText(title, BLUEPRINT_LIMITS.JOB_TITLE_MAX);
    const cleanShop = sanitizeText(shopName, BLUEPRINT_LIMITS.SHOP_NAME_MAX);
    const cleanDesc = sanitizeText(description, BLUEPRINT_LIMITS.JOB_DESC_MAX);
    const cleanShift = sanitizeText(shiftHours, BLUEPRINT_LIMITS.SHIFT_HOURS_MAX);
    const cleanCity = sanitizeText(city, BLUEPRINT_LIMITS.CITY_MAX);
    const cleanArea = sanitizeText(area, BLUEPRINT_LIMITS.AREA_MAX);
    const cleanSub = sanitizeText(subCategory, BLUEPRINT_LIMITS.SUBCATEGORY_MAX);
    const cleanPin = sanitizeText(pincode, BLUEPRINT_LIMITS.PINCODE_MAX).replace(/\D/g, '');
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
      return { ok: false as const, error: 'Job title must be at least 3 characters.' };
    }
    if (!cleanShop) {
      return { ok: false as const, error: 'Please enter your shop or business name.' };
    }
    if (cleanDesc.length < BLUEPRINT_LIMITS.JOB_DESC_MIN) {
      return { ok: false as const, error: 'Please write at least 10 characters describing the work.' };
    }
    if (!Number.isFinite(parsedWage) || parsedWage <= 0 || parsedWage > BLUEPRINT_LIMITS.WAGE_MAX) {
      return { ok: false as const, error: 'Enter a valid wage amount greater than 0.' };
    }
    if (
      !Number.isInteger(parsedWorkers) ||
      parsedWorkers < 1 ||
      parsedWorkers > BLUEPRINT_LIMITS.WORKERS_NEEDED_MAX
    ) {
      return { ok: false as const, error: 'Workers needed must be between 1 and 50.' };
    }
    if (cleanCity.length < 2 || cleanArea.length < 2) {
      return { ok: false as const, error: 'Please enter both city and local market/area.' };
    }
    if (cleanPin && !BLUEPRINT_LIMITS.PINCODE_PATTERN.test(cleanPin)) {
      return { ok: false as const, error: 'PIN code must be a valid 6-digit Indian PIN code.' };
    }
    if (
      lat === null ||
      lng === null ||
      geohash.length < BLUEPRINT_LIMITS.GEOHASH_MIN ||
      cleanLocationLabel.length < 2
    ) {
      return { ok: false as const, error: t.locationRequiredErr };
    }
    if (showPhone && cleanPhone.length < BLUEPRINT_LIMITS.PHONE_MIN_WHEN_SHOWN) {
      return {
        ok: false as const,
        error:
          'Enter a valid contact phone number, or switch off phone sharing to use Chat only.',
      };
    }

    return {
      ok: true as const,
      cleanTitle,
      cleanShop,
      cleanDesc,
      cleanShift,
      cleanCity,
      cleanArea,
      cleanSub,
      cleanPin,
      cleanPhone,
      cleanLocationLabel,
      parsedWage,
      parsedWorkers,
      lat,
      lng,
      geohash,
    };
  }, [
    title,
    shopName,
    description,
    shiftHours,
    city,
    area,
    subCategory,
    pincode,
    showPhone,
    contactPhone,
    locationLabel,
    wageAmount,
    workersNeeded,
    lat,
    lng,
    geohash,
    t.locationRequiredErr,
  ]);

  const executePublish = useCallback(
    async (activeUser: User) => {
      const validated = validateFormInputs();
      if (!validated.ok) {
        setPendingAutoPublish(false);
        setErrorMsg(validated.error);
        return;
      }

      if (!activeUser.emailVerified && !activeUser.phoneNumber) {
        setPendingAutoPublish(false);
        setErrorMsg(
          'Please verify your email address or sign in with Phone OTP / Google before publishing.'
        );
        return;
      }

      setErrorMsg(null);
      setPublishing(true);
      try {
        // 1. Check daily rate limit (max 5 open jobs / user / 24h)
        const limitRef = doc(db, 'users', activeUser.uid, 'rateLimits', 'jobPosts');
        const limitSnap = await getDoc(limitRef);
        const limitExists = limitSnap.exists();
        let existingCount = 0;
        let windowActive = false;

        if (limitExists) {
          const data = limitSnap.data() as { windowStart?: unknown; count?: number };
          existingCount = Number(data.count) || 0;
          const startMs = toMillis(data.windowStart);
          windowActive = startMs > 0 && Date.now() - startMs < DAY_MS + CLOCK_BUFFER_MS;
          if (windowActive && existingCount >= BLUEPRINT_LIMITS.DAILY_JOB_LIMIT) {
            setDailyUsed(existingCount);
            setPendingAutoPublish(false);
            setErrorMsg(t.dailyJobLimitReached);
            return;
          }
        }

        // 2. Ensure minimal shopper profile exists for new phone OTP / Google sign-ups
        let employerName = profile?.displayName || '';
        if (!profile) {
          const userRef = doc(db, 'users', activeUser.uid);
          const existingSnap = await getDoc(userRef);
          if (existingSnap.exists()) {
            const existingData = existingSnap.data() as UserPublicProfile;
            employerName = existingData.displayName;
          } else {
            const derivedName = sanitizeText(
              validated.cleanShop || activeUser.displayName || 'Shopkeeper',
              BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
            );
            const derivedPhone = sanitizeText(
              activeUser.phoneNumber || validated.cleanPhone || '',
              BLUEPRINT_LIMITS.PHONE_MAX
            );
            const derivedEmail = sanitizeText(
              activeUser.email || '',
              BLUEPRINT_LIMITS.EMAIL_MAX
            );

            const newPub: UserPublicProfile = {
              uid: activeUser.uid,
              displayName: derivedName,
              role: 'shopper',
              city: validated.cleanCity,
              area: validated.cleanArea,
              preferredLanguage: language,
              skills: [],
              preferredCategory: category,
            };
            const newPriv: UserPrivateInfo = {
              uid: activeUser.uid,
              email: derivedEmail,
              phone: derivedPhone,
            };

            try {
              await setDoc(userRef, {
                ...newPub,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              await setDoc(doc(db, 'users', activeUser.uid, 'private', 'info'), {
                ...newPriv,
                updatedAt: serverTimestamp(),
              });
              onProfileAutoCreated(newPub, newPriv);
            } catch (err) {
              handleFirestoreError(err, OperationType.CREATE, `users/${activeUser.uid}`);
            }
            employerName = derivedName;
          }
        }

        // 3. Atomically publish job + optional protected phone doc + daily rate limit counter
        const jobRef = doc(collection(db, 'jobs'));
        const path = `jobs/${jobRef.id}`;

        const effectiveSchedule: ScheduleType =
          parsedDays > 1 ? 'date_range' : scheduleType;

        const jobDocPayload: Record<string, unknown> = {
          employerId: activeUser.uid,
          employerName: sanitizeText(
            employerName || validated.cleanShop || 'Shopkeeper',
            BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
          ),
          shopName: validated.cleanShop,
          title: validated.cleanTitle,
          description: validated.cleanDesc,
          category,
          wageAmount: validated.parsedWage,
          wageType,
          scheduleType: effectiveSchedule,
          workDate: resolvedStartDate,
          shiftHours: validated.cleanShift,
          city: validated.cleanCity,
          area: validated.cleanArea,
          lat: validated.lat,
          lng: validated.lng,
          geohash: validated.geohash,
          locationLabel: validated.cleanLocationLabel,
          workersNeeded: validated.parsedWorkers,
          showPhone,
          contactPhone: '',
          status: 'open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        if (validated.cleanSub) {
          jobDocPayload.subCategory = validated.cleanSub;
        }
        if (validated.cleanPin) {
          jobDocPayload.pincode = validated.cleanPin;
        }
        if (parsedDays > 1) {
          jobDocPayload.numberOfDays = parsedDays;
          jobDocPayload.endDate =
            resolvedEndDate || addDaysToYyyyMmDd(resolvedStartDate, parsedDays - 1);
        }

        try {
          const batch = writeBatch(db);
          batch.set(jobRef, jobDocPayload);

          if (showPhone && validated.cleanPhone) {
            batch.set(doc(db, 'jobs', jobRef.id, 'contact', 'info'), {
              jobId: jobRef.id,
              employerId: activeUser.uid,
              contactPhone: validated.cleanPhone,
              updatedAt: serverTimestamp(),
            });
          }

          const nextCount = windowActive ? existingCount + 1 : 1;
          if (!limitExists) {
            batch.set(limitRef, {
              uid: activeUser.uid,
              windowStart: serverTimestamp(),
              count: 1,
              updatedAt: serverTimestamp(),
            });
          } else if (!windowActive) {
            batch.update(limitRef, {
              windowStart: serverTimestamp(),
              count: 1,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.update(limitRef, {
              count: nextCount,
              updatedAt: serverTimestamp(),
            });
          }

          await batch.commit();
          setDailyUsed(nextCount);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }

        // Cache entered fields and shop template for instant 2nd-time suggestions
        saveFieldHistory('job_title', validated.cleanTitle);
        saveFieldHistory('shop_name', validated.cleanShop);
        saveFieldHistory('city', validated.cleanCity);
        saveFieldHistory('area', validated.cleanArea);
        saveFieldHistory('shift_hours', validated.cleanShift);
        if (validated.cleanPin) saveFieldHistory('pincode', validated.cleanPin);
        if (validated.cleanPhone) saveFieldHistory('contact_phone', validated.cleanPhone);
        saveLastShopTemplate({
          shopName: validated.cleanShop,
          city: validated.cleanCity,
          area: validated.cleanArea,
          pincode: validated.cleanPin || undefined,
          lat: validated.lat,
          lng: validated.lng,
          locationLabel: validated.cleanLocationLabel,
          contactPhone: validated.cleanPhone || contactPhone,
          shiftHours: validated.cleanShift,
        });

        setPendingAutoPublish(false);
        clearDraftStorage();
        setPublishedSummary({
          title: validated.cleanTitle,
          shopName: validated.cleanShop,
          wageAmount: validated.parsedWage,
          wageType,
          workDate: resolvedStartDate,
          endDate: parsedDays > 1 ? resolvedEndDate : undefined,
          numberOfDays: parsedDays > 1 ? parsedDays : undefined,
          locationLabel: validated.cleanLocationLabel,
        });
      } catch (err: unknown) {
        setPendingAutoPublish(false);
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.toLowerCase().includes('permission')) {
          setErrorMsg(t.dailyJobLimitReached);
        } else {
          setErrorMsg(msg);
        }
      } finally {
        setPublishing(false);
      }
    },
    [
      validateFormInputs,
      profile,
      language,
      category,
      wageType,
      scheduleType,
      resolvedStartDate,
      resolvedEndDate,
      parsedDays,
      showPhone,
      contactPhone,
      onProfileAutoCreated,
      t.dailyJobLimitReached,
    ]
  );

  // Resume pending auto-publish immediately after Phone OTP / Google login
  useEffect(() => {
    if (currentUser && pendingAutoPublish && !publishing && !autoPublishingRef.current) {
      autoPublishingRef.current = true;
      executePublish(currentUser).finally(() => {
        autoPublishingRef.current = false;
      });
    }
  }, [currentUser, pendingAutoPublish, publishing, executePublish]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const validated = validateFormInputs();
    if (!validated.ok) {
      setErrorMsg(validated.error);
      return;
    }

    if (!currentUser) {
      setPendingAutoPublish(true);
      onRequirePhonePublish(validated.cleanPhone || contactPhone);
      return;
    }

    await executePublish(currentUser);
  };

  const resetFormForNewPost = () => {
    clearDraftStorage();
    setPublishedSummary(null);
    setPendingAutoPublish(false);
    setAiPromptText('');
    setTitle('');
    setShopName('');
    setCategory('shop_helper');
    setSubCategory(SUBCATEGORIES_BY_CATEGORY.shop_helper[0].label);
    setWageAmount('700');
    setWageType('daily');
    setScheduleType('today');
    setCustomDate(formatLocalYyyyMmDd(0));
    setNumberOfDays('1');
    setEndDate(formatLocalYyyyMmDd(0));
    setShiftHours('9:00 AM - 6:00 PM');
    setCity(profile?.city || '');
    setArea(profile?.area || '');
    setPincode('');
    setPinLocalities([]);
    setCustomAreaMode(false);
    setWorkersNeeded('1');
    setDescription('');
    setShowPhone(true);
    setContactPhone(defaultPhone || '');
    setLat(null);
    setLng(null);
    setGeohash('');
    setLocationLabel('');
    setAddressQuery('');
    setWageHint(null);
    setErrorMsg(null);
  };

  if (publishedSummary) {
    const calendarHref = buildGoogleCalendarUrl({
      title: `${publishedSummary.title} (${publishedSummary.shopName})`,
      workDate: publishedSummary.workDate,
      endDate: publishedSummary.endDate,
      numberOfDays: publishedSummary.numberOfDays,
      shiftHours,
      location: publishedSummary.locationLabel,
      details: `${formatWage(publishedSummary.wageAmount)} ${t.wageTypes[publishedSummary.wageType]} · ${t.brand}`,
    });

    return (
      <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center space-y-5">
        <div className="w-14 h-14 rounded-full bg-teal-50 border border-teal-200 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8 text-teal-700" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-slate-900">{t.publishedSuccessTitle}</h2>
          <p className="text-sm text-slate-600 mt-1">{t.publishedSuccessSub}</p>
        </div>

        <div className="text-left bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5 text-sm">
          <div className="font-bold text-slate-900">{publishedSummary.title}</div>
          <div className="text-xs text-slate-600">{publishedSummary.shopName}</div>
          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-700 font-mono-num">
            <span className="font-semibold text-teal-800">
              {formatWage(publishedSummary.wageAmount)} · {t.wageTypes[publishedSummary.wageType]}
            </span>
            <span>·</span>
            <span>
              {formatDateRangeLabel(
                publishedSummary.workDate,
                publishedSummary.endDate,
                publishedSummary.numberOfDays
              )}
              {publishedSummary.numberOfDays && publishedSummary.numberOfDays > 1
                ? ` (${publishedSummary.numberOfDays} ${t.daysCountSuffix})`
                : ''}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-600 pt-0.5">
            <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0" />
            <span className="truncate">{publishedSummary.locationLabel}</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onGoToActivity}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors"
          >
            <Briefcase className="w-4 h-4 shrink-0" />
            <span>{t.viewMyPostsBtn}</span>
          </button>
          <a
            href={calendarHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
          >
            <Calendar className="w-4 h-4 text-teal-700 shrink-0" />
            <span>{t.addToGoogleCalendarBtn}</span>
          </a>
          {onGoToBoard && (
            <button
              type="button"
              onClick={onGoToBoard}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              <span>{t.backToWorkBoardBtn}</span>
            </button>
          )}
          <button
            type="button"
            onClick={resetFormForNewPost}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl transition-colors"
          >
            <span>{t.postAnotherJobBtn}</span>
          </button>
        </div>
      </div>
    );
  }

  const currentDraftObj: PostJobDraft = {
    aiPromptText,
    title,
    shopName,
    category,
    subCategory,
    wageAmount,
    wageType,
    scheduleType,
    customDate,
    endDate,
    numberOfDays,
    shiftHours,
    city,
    area,
    pincode,
    workersNeeded,
    description,
    showPhone,
    contactPhone,
    lat,
    lng,
    geohash,
    locationLabel,
    addressQuery,
    pendingAutoPublish,
  };
  const showDraftActions = hasDraftContent(currentDraftObj);
  const limitReached = dailyUsed !== null && dailyUsed >= BLUEPRINT_LIMITS.DAILY_JOB_LIMIT;
  const subCategoryOptions = SUBCATEGORIES_BY_CATEGORY[category] || [];
  const recentPlacesList = getRecentPlaces();
  const visibleAutocompleteList =
    addressQuery.trim().length >= 2 ? placeSuggestions : [];

  const multiDayTotal =
    parsedDays > 1 && (wageType === 'daily' || wageType === 'festival') && Number(wageAmount) > 0
      ? Number(wageAmount) * parsedDays
      : null;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Draft & Last-Used Quick Fill Bar */}
      {(showDraftActions || lastShopTemplate) && (
        <div className="bg-teal-50 border border-teal-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-teal-900">
          <div className="flex flex-wrap items-center gap-3">
            {showDraftActions && <span>{t.draftSavedNote}</span>}
            {lastShopTemplate && (
              <button
                type="button"
                onClick={handleApplyLastShopTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-teal-900 bg-white hover:bg-teal-100 border border-teal-300 rounded-lg transition-colors"
              >
                <History className="w-3.5 h-3.5 text-teal-700" />
                <span>
                  {t.useLastShopBtn} ({lastShopTemplate.shopName || lastShopTemplate.city})
                </span>
              </button>
            )}
          </div>
          {showDraftActions && (
            <button
              type="button"
              onClick={resetFormForNewPost}
              className="inline-flex items-center gap-1.5 font-semibold text-teal-800 hover:text-teal-950 min-h-[32px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.clearDraftBtn}</span>
            </button>
          )}
        </div>
      )}

      {/* Voice / Text AI Quick Fill Card */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold flex items-center gap-2">
              <Wand2 className="w-4 h-4 text-teal-400 shrink-0" />
              <span>{t.aiQuickFillTitle}</span>
            </h3>
            <p className="text-xs text-slate-300 mt-1">{t.aiQuickFillSub}</p>
          </div>
          <button
            type="button"
            onClick={() => setAssistantOpen(true)}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-teal-400 hover:bg-teal-300 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{t.openVoiceAssistantBtn}</span>
          </button>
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

        {!currentUser && (
          <button
            type="button"
            onClick={onRequireAuthForAi}
            className="text-xs text-teal-300 hover:text-teal-200 underline text-left"
          >
            {t.signInForAiBtn}
          </button>
        )}

        {aiError && (
          <div className="p-2.5 rounded-lg bg-red-950/70 border border-red-700 text-xs text-red-100">
            {aiError}
          </div>
        )}
      </div>

      {/* Main Job Form */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">{t.postJobTitle}</h2>
            <p className="text-sm text-slate-600 mt-1">{t.postJobSubtitle}</p>
          </div>
          {dailyUsed !== null && (
            <span className="text-xs font-mono-num text-slate-600 whitespace-nowrap shrink-0 pt-1">
              {t.dailyLimitCounter
                .replace('{used}', String(dailyUsed))
                .replace('{max}', String(BLUEPRINT_LIMITS.DAILY_JOB_LIMIT))}
            </span>
          )}
        </div>

        {limitReached && (
          <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>{t.dailyJobLimitReached}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Job Title & Shop Name with Cached Input History */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">{t.jobTitleField}</span>
              <AutocompleteInput
                historyKey="job_title"
                required
                minLength={BLUEPRINT_LIMITS.JOB_TITLE_MIN}
                maxLength={BLUEPRINT_LIMITS.JOB_TITLE_MAX}
                value={title}
                onChange={setTitle}
                recentLabel={t.recentUsedLabel}
                placeholder={t.jobTitlePlaceholder}
                className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">{t.shopNameField}</span>
              <AutocompleteInput
                historyKey="shop_name"
                required
                maxLength={BLUEPRINT_LIMITS.SHOP_NAME_MAX}
                value={shopName}
                onChange={setShopName}
                recentLabel={t.recentUsedLabel}
                placeholder={t.shopNamePlaceholder}
                className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>
          </div>

          {/* Streamlined Work Schedule Selector + Google Calendar Link */}
          <div className="space-y-3 p-4 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">
                  {t.scheduleField}
                </span>
                <select
                  value={scheduleType}
                  onChange={(e) => handleScheduleChange(e.target.value as ScheduleType)}
                  className="mt-1 w-full px-3 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {SCHEDULES.map((sched) => {
                    const hint =
                      sched === 'today'
                        ? ` (${formatReadableDate(formatLocalYyyyMmDd(0))})`
                        : sched === 'tomorrow'
                          ? ` (${formatReadableDate(formatLocalYyyyMmDd(1))})`
                          : sched === 'day_after'
                            ? ` (${formatReadableDate(formatLocalYyyyMmDd(2))})`
                            : '';
                    return (
                      <option key={sched} value={sched}>
                        {t.schedules[sched]}
                        {hint}
                      </option>
                    );
                  })}
                </select>
              </label>

              {(scheduleType === 'specific_date' || scheduleType === 'date_range') && (
                <label className="block">
                  <span className="text-xs font-semibold text-slate-700">
                    {t.specificDateField}
                  </span>
                  <input
                    type="date"
                    required
                    min={formatLocalYyyyMmDd(0)}
                    value={customDate}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setCustomDate(nextStart);
                      if (
                        scheduleType === 'date_range' &&
                        BLUEPRINT_LIMITS.DATE_PATTERN.test(nextStart)
                      ) {
                        setEndDate(addDaysToYyyyMmDd(nextStart, parsedDays - 1));
                      }
                    }}
                    className="mt-1 w-full px-3 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </label>
              )}

              {scheduleType === 'date_range' && (
                <>
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-700">
                      {t.numberOfDaysField}
                    </span>
                    <select
                      value={DAYS_DURATION_PRESETS.includes(parsedDays) ? String(parsedDays) : 'custom'}
                      onChange={(e) => {
                        if (e.target.value !== 'custom') {
                          handleDaysCountChange(Number(e.target.value));
                        }
                      }}
                      className="mt-1 w-full px-3 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                    >
                      {DAYS_DURATION_PRESETS.filter((d) => d >= 2).map((d) => (
                        <option key={d} value={String(d)}>
                          {d} {t.daysCountSuffix}
                        </option>
                      ))}
                      {!DAYS_DURATION_PRESETS.includes(parsedDays) && (
                        <option value="custom">
                          {parsedDays} {t.daysCountSuffix}
                        </option>
                      )}
                    </select>
                  </label>

                  <label className="block sm:col-span-3 sm:max-w-[240px]">
                    <span className="text-xs font-semibold text-slate-700">
                      {t.endDateField}
                    </span>
                    <input
                      type="date"
                      required
                      min={resolvedStartDate}
                      value={resolvedEndDate}
                      onChange={(e) => {
                        const nextEnd = e.target.value;
                        setEndDate(nextEnd);
                        const diff = diffDaysInclusive(resolvedStartDate, nextEnd);
                        setNumberOfDays(String(Math.max(2, diff)));
                        setWageHint(null);
                      }}
                      className="mt-1 w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </label>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pt-1">
              <span>
                {t.dateLabel}:{' '}
                <strong className="font-mono-num text-slate-900">
                  {formatDateRangeLabel(resolvedStartDate, resolvedEndDate, parsedDays)}
                </strong>
                {scheduleType === 'date_range' && parsedDays > 1 && (
                  <span className="ml-1.5 font-semibold text-teal-800">
                    ({parsedDays} {t.daysCountSuffix})
                  </span>
                )}
              </span>

              <a
                href={buildGoogleCalendarUrl({
                  title: title.trim() || t.brand,
                  workDate: resolvedStartDate,
                  endDate: scheduleType === 'date_range' ? resolvedEndDate : undefined,
                  numberOfDays: parsedDays,
                  shiftHours,
                  location: locationLabel || [area, city, pincode].filter(Boolean).join(', '),
                  details: description.trim() || undefined,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-teal-800 hover:text-teal-950 underline whitespace-nowrap"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>{t.addToGoogleCalendarBtn}</span>
              </a>
            </div>
          </div>

          {/* Category, Sub-Category, Wage & Pay Basis */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">{t.categoryField}</span>
              <select
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value as JobCategory;
                  setCategory(nextCat);
                  setSubCategory(SUBCATEGORIES_BY_CATEGORY[nextCat]?.[0]?.label || '');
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

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">{t.subCategoryField}</span>
              <select
                value={
                  subCategoryOptions.some((s) => s.label === subCategory)
                    ? subCategory
                    : 'custom'
                }
                onChange={(e) => {
                  setSubCategory(e.target.value === 'custom' ? '' : e.target.value);
                  setWageHint(null);
                }}
                className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {subCategoryOptions.map((sub) => (
                  <option key={sub.id} value={sub.label}>
                    {sub.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              {multiDayTotal !== null && (
                <span className="mt-1 block text-xs font-semibold text-teal-800 font-mono-num">
                  {t.totalMultiDayBudget
                    .replace('{days}', String(parsedDays))
                    .replace('{total}', multiDayTotal.toLocaleString('en-IN'))}
                </span>
              )}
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
          </div>

          {/* Shift Timing Dropdown + Custom + Workers Needed Dropdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">{t.shiftPresetField}</span>
                <select
                  value={matchedShiftPreset ? matchedShiftPreset.id : 'custom'}
                  onChange={(e) => {
                    const preset = SHIFT_PRESETS.find((sp) => sp.id === e.target.value);
                    if (preset) {
                      setShiftHours(preset.shiftHours);
                    } else if (matchedShiftPreset) {
                      setShiftHours('');
                    }
                    setWageHint(null);
                  }}
                  className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {SHIFT_PRESETS.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.label}
                    </option>
                  ))}
                  <option value="custom">{t.customOptionLabel}</option>
                </select>
              </label>

              {!matchedShiftPreset && (
                <AutocompleteInput
                  historyKey="shift_hours"
                  required
                  maxLength={BLUEPRINT_LIMITS.SHIFT_HOURS_MAX}
                  value={shiftHours}
                  onChange={(val) => {
                    setShiftHours(val);
                    setWageHint(null);
                  }}
                  recentLabel={t.recentUsedLabel}
                  placeholder={t.shiftHoursPlaceholder}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              )}
            </div>

            <div className="space-y-2">
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">{t.workersCountField}</span>
                <select
                  value={
                    WORKER_COUNT_PRESETS.includes(Number(workersNeeded))
                      ? workersNeeded
                      : 'custom'
                  }
                  onChange={(e) => {
                    if (e.target.value === 'custom') {
                      setWorkersNeeded('12');
                    } else {
                      setWorkersNeeded(e.target.value);
                    }
                  }}
                  className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 font-mono-num"
                >
                  {WORKER_COUNT_PRESETS.map((num) => (
                    <option key={num} value={String(num)}>
                      {num} {t.workersNeededLabel}
                    </option>
                  ))}
                  <option value="custom">{t.customOptionLabel} (11–50)</option>
                </select>
              </label>

              {!WORKER_COUNT_PRESETS.includes(Number(workersNeeded)) && (
                <input
                  type="number"
                  required
                  min={1}
                  max={BLUEPRINT_LIMITS.WORKERS_NEEDED_MAX}
                  value={workersNeeded}
                  onChange={(e) => setWorkersNeeded(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 font-mono-num"
                />
              )}
            </div>
          </div>

          {/* Grounded Market-Value Fair Wage Checker */}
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
                className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                  wageHint.assessment === 'low'
                    ? 'bg-amber-50 border-amber-200 text-amber-950'
                    : 'bg-teal-50/70 border-teal-200 text-slate-800'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 font-semibold">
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
                    {wageHint.perHourEquivalent ? (
                      <span className="font-mono-num text-slate-600">
                        (~₹{wageHint.perHourEquivalent}/hr · {wageHint.hoursCount}h)
                      </span>
                    ) : null}
                  </div>

                  {wageHint.recommendedWage && (
                    <button
                      type="button"
                      onClick={() => setWageAmount(String(wageHint.recommendedWage))}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors shrink-0"
                    >
                      {t.applyFairWageBtn.replace('{amount}', String(wageHint.recommendedWage))}
                    </button>
                  )}
                </div>

                <p>{wageHint.hintText}</p>
                {wageHint.warningText && (
                  <p className="font-medium text-amber-900">{wageHint.warningText}</p>
                )}
              </div>
            )}

            {wageHintError && <p className="text-xs text-red-700">{wageHintError}</p>}
          </div>

          {/* Streamlined Work Location Card: Search + GPS Auto-Fill + PIN / City / Locality + Map */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3.5">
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
                {locating ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <Crosshair className="w-4 h-4 shrink-0" />
                )}
                <span>{locating ? t.locatingBtn : t.useMyLocationBtn}</span>
              </button>
            </div>

            {/* Pan-India Place / Address / PIN Autocomplete */}
            <div ref={suggestBoxRef} className="relative">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={addressQuery}
                    onFocus={() => setSuggestionsOpen(true)}
                    onChange={(e) => {
                      setAddressQuery(e.target.value);
                      setSuggestionsOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleGeocodeAddress();
                      }
                    }}
                    placeholder={t.searchAddressPlaceholder}
                    className="w-full pl-9 pr-8 py-2.5 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {suggestionsLoading && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-700 absolute right-3 top-1/2 -translate-y-1/2" />
                  )}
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

              {suggestionsOpen &&
                (visibleAutocompleteList.length > 0 ||
                  (addressQuery.trim().length < 2 && recentPlacesList.length > 0)) && (
                  <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-64 overflow-y-auto">
                    <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 text-[11px] font-semibold text-slate-500">
                      {addressQuery.trim().length < 2
                        ? t.recentUsedLabel
                        : `${t.placeSuggestionsHint} (${visibleAutocompleteList.length})`}
                    </div>
                    {(addressQuery.trim().length < 2
                      ? recentPlacesList.map((r) => ({
                          ...r,
                          source: 'directory' as const,
                        }))
                      : visibleAutocompleteList
                    ).map((place) => (
                      <button
                        key={place.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectPlaceSuggestion(place);
                        }}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-teal-50 border-b border-slate-100 last:border-b-0 flex items-start gap-2.5 transition-colors"
                      >
                        <MapPin className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {place.primaryName}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {place.secondaryLabel}
                          </div>
                        </div>
                        {place.pincode && (
                          <span className="text-[10px] font-mono-num font-semibold text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded shrink-0">
                            {place.pincode}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
            </div>

            {/* Minimal Required Location Fields: PIN Code (All-India Lookup) · City · Locality */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">{t.pincodeField}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => handlePincodeChange(e.target.value)}
                  placeholder={t.pincodePlaceholder}
                  className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white font-mono-num focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-700">{t.cityField}</span>
                <AutocompleteInput
                  historyKey="city"
                  required
                  minLength={2}
                  maxLength={BLUEPRINT_LIMITS.CITY_MAX}
                  value={city}
                  onChange={(val) => {
                    setCity(val);
                    setWageHint(null);
                  }}
                  extraSuggestions={INDIA_CITY_DIRECTORY.map((c) => c.city)}
                  recentLabel={t.recentUsedLabel}
                  placeholder={t.cityPlaceholder}
                  className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </label>

              <div className="block">
                <span className="text-xs font-semibold text-slate-700">{t.areaField}</span>
                {pinLocalities.length > 0 && !customAreaMode ? (
                  <select
                    value={pinLocalities.some((l) => l.area === area) ? area : '__custom__'}
                    onChange={async (e) => {
                      const val = e.target.value;
                      if (val === '__custom__') {
                        setCustomAreaMode(true);
                        setArea('');
                        return;
                      }
                      const chosen = pinLocalities.find((l) => l.area === val);
                      if (chosen) {
                        await handleSelectPlaceSuggestion(chosen);
                      }
                    }}
                    className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="" disabled>
                      {t.selectLocalityFromPin.replace('{pin}', pincode)}
                    </option>
                    {pinLocalities.map((loc) => (
                      <option key={loc.id} value={loc.area}>
                        {loc.area} ({loc.city})
                      </option>
                    ))}
                    <option value="__custom__">{t.customOptionLabel}</option>
                  </select>
                ) : (
                  <div className="space-y-1">
                    <AutocompleteInput
                      historyKey="area"
                      required
                      minLength={2}
                      maxLength={BLUEPRINT_LIMITS.AREA_MAX}
                      value={area}
                      onChange={setArea}
                      extraSuggestions={matchedCityPreset?.localities.map((l) => l.name) || []}
                      recentLabel={t.recentUsedLabel}
                      placeholder={t.areaPlaceholder}
                      className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      {(area.trim().length >= 2 || city.trim().length >= 2) && (
                        <button
                          type="button"
                          disabled={locating}
                          onClick={handleResolveStructuredArea}
                          className="text-[11px] font-semibold text-teal-700 hover:underline inline-flex items-center gap-1"
                        >
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>{t.pinAreaOnMapBtn}</span>
                        </button>
                      )}
                      {pinLocalities.length > 0 && customAreaMode && (
                        <button
                          type="button"
                          onClick={() => setCustomAreaMode(false)}
                          className="text-[11px] font-semibold text-slate-600 hover:underline"
                        >
                          {t.selectLocalityFromPin.replace('{pin}', pincode)}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Interactive Leaflet Map with GPS dot & popup */}
            <LocationPickerMap
              lat={lat}
              lng={lng}
              locationLabel={locationLabel}
              pincode={pincode}
              userGpsCoords={userGpsCoords}
              recenterLabel={t.recenterGpsBtn}
              onChange={(nextLat, nextLng) => applyCoordinates(nextLat, nextLng, undefined, true)}
              onRecenterGps={handleUseCurrentLocation}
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

            {locationError && <p className="text-xs text-red-700">{locationError}</p>}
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
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 z-10" />
                  <AutocompleteInput
                    historyKey="contact_phone"
                    type="tel"
                    required={showPhone}
                    maxLength={BLUEPRINT_LIMITS.PHONE_MAX}
                    value={contactPhone}
                    onChange={setContactPhone}
                    recentLabel={t.recentUsedLabel}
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
              disabled={publishing || limitReached}
              className="min-h-[48px] px-6 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              {publishing ? t.publishing : t.publishJobBtn}
            </button>
          </div>
        </form>
      </div>

      <VoiceFormAssistantModal
        isOpen={assistantOpen}
        mode="job_post"
        language={language}
        currentDraft={{
          title,
          shopName,
          category,
          subCategory,
          wageAmount: Number(wageAmount) || undefined,
          wageType,
          scheduleType,
          workDate: resolvedStartDate,
          numberOfDays: parsedDays,
          endDate: resolvedEndDate || undefined,
          shiftHours,
          city,
          area,
          pincode,
          workersNeeded: Number(workersNeeded) || undefined,
          description,
          contactPhone,
        }}
        t={t}
        onClose={() => setAssistantOpen(false)}
        onApplyJobPatch={handleApplyAssistantPatch}
      />
    </div>
  );
}
