import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import {
  BLUEPRINT_LIMITS,
  JobCategory,
  LanguageCode,
  ScheduleType,
  WageType,
} from './src/types';
import { calculateMarketWageBenchmark } from './src/data/marketWages';
import { KNOWN_INDIA_PLACES } from './src/data/indiaLocations';
import {
  findNearestOfflinePincode,
  isSameIndiaState,
  lookupOfflinePincode,
  resolveHintState,
  searchOfflinePincodeDirectory,
} from './server/indiaPincodeDirectory';
import { addDaysToYyyyMmDd, getTodayIstYyyyMmDd } from './src/utils/dates';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
const FALLBACK_TEXT_MODEL = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite';
const TRANSCRIBE_MODEL = process.env.GEMINI_TRANSCRIBE_MODEL || 'gemini-3.5-transcribe';
const TTS_MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-lite-tts';
const GOOGLE_MAPS_API_KEY = (process.env.GOOGLE_MAPS_API_KEY || '').trim();
const GMP_SOLUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
const GOOGLE_PLACES_DAILY_CAP = Math.max(
  1,
  Number(process.env.GOOGLE_PLACES_DAILY_CAP) || 1000
);

const GEOCODING_PROVIDER = (process.env.GEOCODING_PROVIDER || 'auto').trim().toLowerCase();
const NOMINATIM_URL = (process.env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org').replace(
  /\/+$/,
  ''
);
const PHOTON_URL = (process.env.PHOTON_URL || 'https://photon.komoot.io').replace(/\/+$/, '');
const POSTAL_API_URL = (process.env.POSTAL_API_URL || 'https://api.postalpincode.in').replace(
  /\/+$/,
  ''
);
const NOMINATIM_MIN_INTERVAL_MS = Math.max(
  1000,
  Number(process.env.NOMINATIM_MIN_INTERVAL_MS) || 1050
);

const VALID_CATEGORIES: JobCategory[] = [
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
const VALID_WAGE_TYPES: WageType[] = ['daily', 'hourly', 'monthly', 'festival'];
const VALID_SCHEDULES: ScheduleType[] = [
  'today',
  'tomorrow',
  'day_after',
  'specific_date',
  'date_range',
];
const VALID_LANGS: LanguageCode[] = ['en', 'hi', 'mr', 'bn', 'ta'];

const LANG_NAMES: Record<LanguageCode, string> = {
  en: 'Simple everyday English',
  hi: 'Simple everyday Hindi (हिन्दी in Devanagari script)',
  mr: 'Simple everyday Marathi (मराठी in Devanagari script)',
  bn: 'Simple everyday Bengali (বাংলা in Bengali script)',
  ta: 'Simple everyday Tamil (தமிழ் in Tamil script)',
};

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

let cachedTtsAi: GoogleGenAI | null = null;
function getTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!cachedTtsAi) {
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsAi;
}

const SERVER_AI_ATTEMPT_TIMEOUT_MS = 11_500;

function withServerAiTimeout<T>(promise: Promise<T>, timeoutMs = SERVER_AI_ATTEMPT_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const timeoutErr = new Error('AI request timed out.') as Error & {
        status?: number;
      };
      timeoutErr.status = 504;
      reject(timeoutErr);
    }, timeoutMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function isRetryableModelError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();

  // Never retry billing depletion or invalid API credentials on a second model call
  if (
    status === 402 ||
    status === 401 ||
    msg.includes('prepayment credits') ||
    msg.includes('credits are depleted') ||
    msg.includes('"code":402') ||
    msg.includes('api_key_invalid') ||
    msg.includes('api key not valid')
  ) {
    return false;
  }

  // Retry once on fallback model when primary model returns 404, 403, or 400 model/config errors
  if (status === 404 || msg.includes('not_found') || msg.includes('model not found')) {
    return true;
  }
  if (status === 403 || msg.includes('permission_denied')) {
    return true;
  }
  if (
    status === 400 &&
    (msg.includes('model') ||
      msg.includes('thinking') ||
      msg.includes('config') ||
      msg.includes('support') ||
      msg.includes('invalid') ||
      msg.includes('argument') ||
      msg.includes('schema') ||
      msg.includes('mime') ||
      msg.includes('feature') ||
      msg.includes('location') ||
      msg.includes('unavailable'))
  ) {
    return true;
  }

  return (
    status === 503 ||
    status === 429 ||
    status === 500 ||
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand')
  );
}

async function generateWithFallback(
  ai: GoogleGenAI,
  primaryModel: string,
  params: {
    contents: unknown;
    config?: Record<string, unknown>;
  }
) {
  try {
    return await withServerAiTimeout(
      ai.models.generateContent({
        model: primaryModel,
        contents: params.contents as never,
        config: params.config as never,
      })
    );
  } catch (err) {
    if (primaryModel !== FALLBACK_TEXT_MODEL && isRetryableModelError(err)) {
      const fallbackConfig = params.config ? { ...params.config } : undefined;
      if (fallbackConfig && 'thinkingConfig' in fallbackConfig) {
        delete fallbackConfig.thinkingConfig;
      }
      return await withServerAiTimeout(
        ai.models.generateContent({
          model: FALLBACK_TEXT_MODEL,
          contents: params.contents as never,
          config: fallbackConfig as never,
        })
      );
    }
    throw err;
  }
}

// --- Firebase ID Token Verification (no Admin SDK IAM needed) ---
interface CachedToken {
  uid: string;
  expiresAt: number;
}
const tokenCache = new Map<string, CachedToken>();

async function verifyFirebaseIdToken(idToken: string): Promise<string | null> {
  const cached = tokenCache.get(idToken);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.uid;
  }

  const lookupUrl = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
    firebaseConfig.apiKey
  )}`;
  const res = await fetch(lookupUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  });

  if (!res.ok) {
    return null;
  }

  const data = (await res.json()) as { users?: Array<{ localId?: string }> };
  const uid = data.users?.[0]?.localId;
  if (!uid) return null;

  tokenCache.set(idToken, {
    uid,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });
  return uid;
}

// --- Per-User Sliding Window Rate Limiters ---
const userMinuteWindow = new Map<string, number[]>();
const userHourWindow = new Map<string, number[]>();
const MAX_PER_MINUTE = 20;
const MAX_PER_HOUR = 120;

// Separate higher sliding-window limit specifically for /api/places-search & /api/place-details
const placesMinuteWindow = new Map<string, number[]>();
const placesHourWindow = new Map<string, number[]>();
const PLACES_MAX_PER_MINUTE = 60;
const PLACES_MAX_PER_HOUR = 600;

function checkSlidingRateLimit(
  minuteMap: Map<string, number[]>,
  hourMap: Map<string, number[]>,
  key: string,
  maxPerMinute: number,
  maxPerHour: number
): { allowed: boolean; retryAfterSeconds?: number } {
  const now = Date.now();
  const minCutoff = now - 60_000;
  const hourCutoff = now - 3_600_000;

  const recentMin = (minuteMap.get(key) || []).filter((ts) => ts > minCutoff);
  if (recentMin.length >= maxPerMinute) {
    const oldest = recentMin[0];
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + 60_000 - now) / 1000)),
    };
  }

  const recentHour = (hourMap.get(key) || []).filter((ts) => ts > hourCutoff);
  if (recentHour.length >= maxPerHour) {
    const oldest = recentHour[0];
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + 3_600_000 - now) / 1000)),
    };
  }

  recentMin.push(now);
  recentHour.push(now);
  minuteMap.set(key, recentMin);
  hourMap.set(key, recentHour);
  return { allowed: true };
}

function checkRateLimit(uid: string): { allowed: boolean; retryAfterSeconds?: number } {
  return checkSlidingRateLimit(
    userMinuteWindow,
    userHourWindow,
    uid,
    MAX_PER_MINUTE,
    MAX_PER_HOUR
  );
}

function checkPlacesRateLimit(key: string): { allowed: boolean; retryAfterSeconds?: number } {
  return checkSlidingRateLimit(
    placesMinuteWindow,
    placesHourWindow,
    key,
    PLACES_MAX_PER_MINUTE,
    PLACES_MAX_PER_HOUR
  );
}

interface AuthedRequest extends Request {
  uid?: string;
}

async function requireAuthAndRateLimit(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ error: 'Authentication required for AI features.' });
      return;
    }

    const uid = await verifyFirebaseIdToken(token);
    if (!uid) {
      res.status(401).json({ error: 'Invalid or expired login session.' });
      return;
    }

    const rate = checkRateLimit(uid);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Too many AI requests. Please wait ${rate.retryAfterSeconds}s and try again.`,
      });
      return;
    }

    req.uid = uid;
    next();
  } catch (err) {
    next(err);
  }
}

async function optionalAuthAndRateLimit(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    let rateKey = `ip:${req.ip || 'guest'}`;

    if (token) {
      const uid = await verifyFirebaseIdToken(token);
      if (uid) {
        req.uid = uid;
        rateKey = uid;
      }
    }

    const rate = checkRateLimit(rateKey);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Too many location requests. Please wait ${rate.retryAfterSeconds}s and try again.`,
      });
      return;
    }

    next();
  } catch (err) {
    next(err);
  }
}

async function placesAuthAndRateLimit(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    let rateKey = `ip:${req.ip || 'guest'}`;

    if (token) {
      const uid = await verifyFirebaseIdToken(token);
      if (uid) {
        req.uid = uid;
        rateKey = uid;
      }
    }

    const rate = checkPlacesRateLimit(rateKey);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Too many places search requests. Please wait ${rate.retryAfterSeconds}s and try again.`,
      });
      return;
    }

    next();
  } catch (err) {
    next(err);
  }
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : fallback;
}

function computeLocalDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface GeoPointResult {
  lat: number;
  lng: number;
  label: string;
  isApproximate?: boolean;
  source?: 'google' | 'directory' | 'osm' | 'indiapost' | 'gemini';
}

const geocodeCache = new Map<string, GeoPointResult | null>();
const reverseGeocodeCache = new Map<string, ReverseGeoStructured>();

let nominatimQueue: Promise<void> = Promise.resolve();
let lastNominatimCallAt = 0;

function allowOnlineNominatim(): boolean {
  return GEOCODING_PROVIDER !== 'offline_only' && GEOCODING_PROVIDER !== 'photon';
}

function allowOnlinePhoton(): boolean {
  return GEOCODING_PROVIDER !== 'offline_only' && GEOCODING_PROVIDER !== 'nominatim';
}

function allowOnlinePostalApi(): boolean {
  return GEOCODING_PROVIDER !== 'offline_only';
}

async function fetchNominatimRateLimited(
  url: string,
  timeoutMs = 3800
): Promise<globalThis.Response> {
  const run = async () => {
    const waitMs = Math.max(0, lastNominatimCallAt + NOMINATIM_MIN_INTERVAL_MS - Date.now());
    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    lastNominatimCallAt = Date.now();
    return fetchWithTimeout(
      url,
      {
        headers: {
          'User-Agent': 'KaamSetu/1.0 (local-work-bridge)',
          'Accept-Language': 'en',
        },
      },
      timeoutMs
    );
  };
  const pending = nominatimQueue.then(run, run);
  nominatimQueue = pending.then(
    () => undefined,
    () => undefined
  );
  return pending;
}

const INDIAN_AREA_FALLBACKS: Array<{
  keywords: string[];
  lat: number;
  lng: number;
  label: string;
  state: string;
}> = [
  { keywords: ['andheri', 'mumbai'], lat: 19.1197, lng: 72.8464, label: 'Andheri West, Mumbai', state: 'Maharashtra' },
  { keywords: ['dadar'], lat: 19.0178, lng: 72.8478, label: 'Dadar Market, Mumbai', state: 'Maharashtra' },
  { keywords: ['bandra'], lat: 19.0596, lng: 72.8295, label: 'Bandra, Mumbai', state: 'Maharashtra' },
  { keywords: ['mumbai', 'bombay'], lat: 19.076, lng: 72.8777, label: 'Mumbai, Maharashtra', state: 'Maharashtra' },
  { keywords: ['karol bagh'], lat: 28.6519, lng: 77.1909, label: 'Karol Bagh, New Delhi', state: 'Delhi' },
  { keywords: ['connaught', 'chandni chowk'], lat: 28.6315, lng: 77.2167, label: 'Central Delhi, Delhi', state: 'Delhi' },
  { keywords: ['delhi', 'new delhi'], lat: 28.6139, lng: 77.209, label: 'New Delhi, Delhi', state: 'Delhi' },
  { keywords: ['kothrud'], lat: 18.5074, lng: 73.8077, label: 'Kothrud, Pune', state: 'Maharashtra' },
  { keywords: ['pune'], lat: 18.5204, lng: 73.8567, label: 'Pune, Maharashtra', state: 'Maharashtra' },
  { keywords: ['koramangala'], lat: 12.9352, lng: 77.6245, label: 'Koramangala, Bengaluru', state: 'Karnataka' },
  { keywords: ['bengaluru', 'bangalore'], lat: 12.9716, lng: 77.5946, label: 'Bengaluru, Karnataka', state: 'Karnataka' },
  { keywords: ['salt lake', 'kolkata', 'calcutta'], lat: 22.5726, lng: 88.3639, label: 'Kolkata, West Bengal', state: 'West Bengal' },
  { keywords: ['t. nagar', 't nagar', 'chennai', 'madras'], lat: 13.0827, lng: 80.2707, label: 'Chennai, Tamil Nadu', state: 'Tamil Nadu' },
  { keywords: ['hyderabad'], lat: 17.385, lng: 78.4867, label: 'Hyderabad, Telangana', state: 'Telangana' },
  { keywords: ['ahmedabad'], lat: 23.0225, lng: 72.5714, label: 'Ahmedabad, Gujarat', state: 'Gujarat' },
  { keywords: ['jaipur'], lat: 26.9124, lng: 75.7873, label: 'Jaipur, Rajasthan', state: 'Rajasthan' },
  { keywords: ['lucknow'], lat: 26.8467, lng: 80.9462, label: 'Lucknow, Uttar Pradesh', state: 'Uttar Pradesh' },
  { keywords: ['surat'], lat: 21.1702, lng: 72.8311, label: 'Surat, Gujarat', state: 'Gujarat' },
  { keywords: ['indore'], lat: 22.7196, lng: 75.8577, label: 'Indore, Madhya Pradesh', state: 'Madhya Pradesh' },
  { keywords: ['patna'], lat: 25.5941, lng: 85.1376, label: 'Patna, Bihar', state: 'Bihar' },
];

function lookupFallbackIndiaLocation(rawQuery: string, cityHint = '', stateHint = ''): GeoPointResult | null {
  const lower = rawQuery.toLowerCase();
  const hintState = resolveHintState(cityHint, stateHint);
  const candidates = hintState
    ? INDIAN_AREA_FALLBACKS.filter((entry) => isSameIndiaState(entry.state, hintState))
    : INDIAN_AREA_FALLBACKS;
  for (const entry of candidates) {
    if (entry.keywords.every((k) => lower.includes(k))) {
      return { lat: entry.lat, lng: entry.lng, label: entry.label, isApproximate: true, source: 'directory' };
    }
  }
  for (const entry of candidates) {
    if (entry.keywords.some((k) => lower.includes(k))) {
      return { lat: entry.lat, lng: entry.lng, label: entry.label, isApproximate: true, source: 'directory' };
    }
  }
  return null;
}

async function geocodeAddress(rawQuery: string, cityHint = '', stateHint = ''): Promise<GeoPointResult | null> {
  const q = rawQuery.trim().slice(0, 200);
  if (q.length < 2) return null;
  const resolvedHintState = resolveHintState(cityHint, stateHint);
  const cacheKey = `${q.toLowerCase()}|${cityHint.toLowerCase()}|${resolvedHintState}`;
  if (geocodeCache.has(cacheKey)) {
    return geocodeCache.get(cacheKey) || null;
  }

  // 1. Check bundled All-India Post PIN directory first (centroid-based -> approximate, strict state guard)
  const offlineMatches = searchOfflinePincodeDirectory(q, cityHint, '', 1, stateHint);
  if (offlineMatches[0] && isWithinIndiaBounds(offlineMatches[0].lat, offlineMatches[0].lng)) {
    const res: GeoPointResult = {
      lat: offlineMatches[0].lat,
      lng: offlineMatches[0].lng,
      label: offlineMatches[0].fullLabel,
      source: 'indiapost',
      isApproximate: true,
    };
    geocodeCache.set(cacheKey, res);
    return res;
  }

  const runSearch = async (countryBias: boolean): Promise<GeoPointResult | null> => {
    if (!allowOnlineNominatim()) return null;
    const params = new URLSearchParams({
      format: 'jsonv2',
      limit: '3',
      addressdetails: '1',
      q: [q, cityHint && !q.toLowerCase().includes(cityHint.toLowerCase()) ? cityHint : '']
        .filter(Boolean)
        .join(', '),
    });
    if (countryBias) params.set('countrycodes', 'in');

    const res = await fetchNominatimRateLimited(
      `${NOMINATIM_URL}/search?${params.toString()}`,
      3800
    );
    if (!res.ok) return null;
    const arr = (await res.json()) as Array<{
      lat?: string;
      lon?: string;
      display_name?: string;
      address?: Record<string, string>;
    }>;
    if (!arr || arr.length === 0) return null;
    for (const item of arr) {
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || !isWithinIndiaBounds(lat, lng)) continue;
      const itemState = item.address?.state || '';
      if (resolvedHintState && itemState && !isSameIndiaState(itemState, resolvedHintState)) {
        continue;
      }
      const shortLabel = (item.display_name || q)
        .split(',')
        .slice(0, 3)
        .map((s) => s.trim())
        .filter(Boolean)
        .join(', ')
        .slice(0, BLUEPRINT_LIMITS.LOCATION_LABEL_MAX);
      return {
        lat,
        lng,
        label: shortLabel || q.slice(0, BLUEPRINT_LIMITS.LOCATION_LABEL_MAX),
        source: 'osm',
        isApproximate: Boolean(resolvedHintState && !itemState),
      };
    }
    return null;
  };

  try {
    let found = await runSearch(true);
    if (!found) {
      found = await runSearch(false);
    }
    if (!found) {
      found = lookupFallbackIndiaLocation(q, cityHint, stateHint);
    }
    if (geocodeCache.size > 400) {
      geocodeCache.clear();
    }
    geocodeCache.set(cacheKey, found);
    return found;
  } catch {
    return lookupFallbackIndiaLocation(q, cityHint, stateHint);
  }
}

interface ReverseGeoStructured {
  label: string;
  city: string;
  area: string;
  state: string;
  pincode: string;
}

async function reverseGeocodePoint(lat: number, lng: number): Promise<ReverseGeoStructured> {
  const coordFallback = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  const cacheKey = `${lat.toFixed(4)}_${lng.toFixed(4)}`;
  const cached = reverseGeocodeCache.get(cacheKey);
  if (cached) return cached;

  const offlineNearest = findNearestOfflinePincode(lat, lng, 25);

  if (!allowOnlineNominatim()) {
    if (offlineNearest) {
      const result: ReverseGeoStructured = {
        label: offlineNearest.label,
        city: offlineNearest.city,
        area: offlineNearest.area,
        state: offlineNearest.state,
        pincode: offlineNearest.pincode,
      };
      reverseGeocodeCache.set(cacheKey, result);
      return result;
    }
    return { label: coordFallback, city: '', area: '', state: '', pincode: '' };
  }

  try {
    const params = new URLSearchParams({
      format: 'jsonv2',
      lat: String(lat),
      lon: String(lng),
      zoom: '16',
      addressdetails: '1',
    });
    const res = await fetchNominatimRateLimited(
      `${NOMINATIM_URL}/reverse?${params.toString()}`,
      4000
    );
    if (!res.ok) {
      if (offlineNearest) {
        return {
          label: offlineNearest.label,
          city: offlineNearest.city,
          area: offlineNearest.area,
          state: offlineNearest.state,
          pincode: offlineNearest.pincode,
        };
      }
      return { label: coordFallback, city: '', area: '', state: '', pincode: '' };
    }
    const data = (await res.json()) as {
      display_name?: string;
      address?: Record<string, string>;
    };
    const addr = data.address || {};
    const area = clampString(
      addr.neighbourhood ||
        addr.suburb ||
        addr.quarter ||
        addr.road ||
        addr.village ||
        addr.town ||
        offlineNearest?.area ||
        '',
      BLUEPRINT_LIMITS.AREA_MAX
    );
    const city = clampString(
      addr.city ||
        addr.town ||
        addr.state_district ||
        addr.county ||
        addr.village ||
        offlineNearest?.city ||
        '',
      BLUEPRINT_LIMITS.CITY_MAX
    );
    const state = clampString(addr.state || offlineNearest?.state || '', 50);
    let pincode = clampString((addr.postcode || '').replace(/\D/g, ''), BLUEPRINT_LIMITS.PINCODE_MAX);

    if (!BLUEPRINT_LIMITS.PINCODE_PATTERN.test(pincode)) {
      pincode = '';
      // Enrich missing PIN from bundled offline directory first before hitting online API
      const lookupTerm = [area, city].filter(Boolean).join(', ');
      if (lookupTerm.length >= 2) {
        const offlinePinHit = searchOfflinePincodeDirectory(lookupTerm, city, '', 1)[0];
        if (offlinePinHit && BLUEPRINT_LIMITS.PINCODE_PATTERN.test(offlinePinHit.pincode)) {
          pincode = offlinePinHit.pincode;
        }
      }
      if (!pincode && offlineNearest?.distanceKm !== undefined && offlineNearest.distanceKm <= 8) {
        pincode = offlineNearest.pincode;
      }
      if (!pincode && allowOnlinePostalApi() && (area || city).length >= 3) {
        try {
          const poRes = await fetchWithTimeout(
            `${POSTAL_API_URL}/postoffice/${encodeURIComponent(area || city)}`,
            { headers: { 'User-Agent': 'KaamSetu/1.0 (local-work-bridge)' } },
            2500
          );
          if (poRes.ok) {
            const poJson = (await poRes.json()) as Array<{
              Status?: string;
              PostOffice?: Array<{ Pincode?: string; District?: string; State?: string }>;
            }>;
            const list = poJson?.[0]?.Status === 'Success' ? poJson[0].PostOffice || [] : [];
            const matchedPo =
              list.find(
                (p) =>
                  city &&
                  (p.District || '').toLowerCase().includes(city.toLowerCase().replace(/\s+district$/, ''))
              ) || list[0];
            if (matchedPo?.Pincode && BLUEPRINT_LIMITS.PINCODE_PATTERN.test(matchedPo.Pincode)) {
              pincode = matchedPo.Pincode;
            }
          }
        } catch {
          // ignore enrichment failure
        }
      }
    }

    const labelParts = [area, city, state, pincode].filter(Boolean);
    const label =
      labelParts.length > 0
        ? labelParts.join(', ').slice(0, BLUEPRINT_LIMITS.LOCATION_LABEL_MAX)
        : data.display_name
          ? data.display_name
              .split(',')
              .slice(0, 3)
              .map((s) => s.trim())
              .join(', ')
              .slice(0, BLUEPRINT_LIMITS.LOCATION_LABEL_MAX)
          : offlineNearest?.label || coordFallback;

    const result: ReverseGeoStructured = {
      label,
      city,
      area: area || city,
      state,
      pincode,
    };
    if (reverseGeocodeCache.size > 400) {
      reverseGeocodeCache.clear();
    }
    reverseGeocodeCache.set(cacheKey, result);
    return result;
  } catch {
    if (offlineNearest) {
      return {
        label: offlineNearest.label,
        city: offlineNearest.city,
        area: offlineNearest.area,
        state: offlineNearest.state,
        pincode: offlineNearest.pincode,
      };
    }
    return { label: coordFallback, city: '', area: '', state: '', pincode: '' };
  }
}

interface PlaceSuggestionItem {
  id: string;
  placeId?: string;
  needsDetails?: boolean;
  primaryName: string;
  secondaryLabel: string;
  fullLabel: string;
  city: string;
  area: string;
  state: string;
  pincode: string;
  lat: number;
  lng: number;
  source: 'google' | 'directory' | 'osm' | 'indiapost' | 'gemini';
  isApproximate?: boolean;
}

const placesAutocompleteCache = new Map<string, PlaceSuggestionItem[]>();
const pincodeLookupCache = new Map<string, PlaceSuggestionItem[]>();
const googlePlacesSearchCache = new Map<
  string,
  { expiresAt: number; suggestions: PlaceSuggestionItem[] }
>();
const googlePlaceDetailsCache = new Map<
  string,
  { expiresAt: number; place: PlaceSuggestionItem }
>();
const GOOGLE_SEARCH_CACHE_TTL_MS = 60 * 60 * 1000;
const GOOGLE_DETAILS_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

let googleDailyQuotaState = {
  dateKey: getTodayIstYyyyMmDd(),
  count: 0,
};

function hasGooglePlacesDailyQuota(): boolean {
  const today = getTodayIstYyyyMmDd();
  if (googleDailyQuotaState.dateKey !== today) {
    googleDailyQuotaState = { dateKey: today, count: 0 };
  }
  return googleDailyQuotaState.count < GOOGLE_PLACES_DAILY_CAP;
}

function recordGooglePlacesOutboundCall(): void {
  const today = getTodayIstYyyyMmDd();
  if (googleDailyQuotaState.dateKey !== today) {
    googleDailyQuotaState = { dateKey: today, count: 0 };
  }
  googleDailyQuotaState.count += 1;
}

function isWithinIndiaBounds(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= 6.4 &&
    lat <= 37.6 &&
    lng >= 68.0 &&
    lng <= 97.6
  );
}

function normalizePlaceText(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .replace(/[,./\\-]+/g, ' ')
    .replace(/\b(taan|tana|tand)\b/g, 'tand')
    .replace(/\b(bagh|baag|bag)\b/g, 'bagh')
    .replace(/\b(bazaar|bazar)\b/g, 'bazar')
    .replace(/\b(cantonment|cantt)\b/g, 'cantt')
    .replace(/\b(chauk|chowk)\b/g, 'chowk')
    .replace(/\b(gunj|ganj)\b/g, 'ganj')
    .replace(/\b(milanee|miloni)\b/g, 'miloni')
    .replace(/\brd\b/g, 'road')
    .replace(/\bmkt\b/g, 'market')
    .replace(/\bngr\b/g, 'nagar')
    .replace(/\s+/g, ' ')
    .trim();
}

function squashPhoneticKey(raw: string): string {
  return normalizePlaceText(raw)
    .replace(/\s+/g, '')
    .replace(/bh/g, 'b')
    .replace(/gh/g, 'g')
    .replace(/kh/g, 'k')
    .replace(/dh/g, 'd')
    .replace(/th/g, 't')
    .replace(/ph/g, 'p')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a');
}

function bigrams(str: string): Set<string> {
  const out = new Set<string>();
  if (str.length < 2) {
    if (str) out.add(str);
    return out;
  }
  for (let i = 0; i < str.length - 1; i += 1) {
    out.add(str.slice(i, i + 2));
  }
  return out;
}

function diceSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const setA = bigrams(a);
  const setB = bigrams(b);
  let overlap = 0;
  for (const item of setA) {
    if (setB.has(item)) overlap += 1;
  }
  return (2 * overlap) / (setA.size + setB.size);
}

function scoreTokensAgainstHaystack(tokens: string[], haystackNorm: string, haystackSquash = ''): number {
  if (tokens.length === 0) return 0;
  let matched = 0;
  let exactPhraseBonus = 0;
  const hayWords = haystackNorm.split(' ');
  const fullSquash = haystackSquash || squashPhoneticKey(haystackNorm);

  for (const tok of tokens) {
    const tokSquash = squashPhoneticKey(tok);
    if (haystackNorm.includes(tok) || (tokSquash.length >= 4 && fullSquash.includes(tokSquash))) {
      matched += 1;
      if (hayWords.some((w) => w.startsWith(tok))) {
        exactPhraseBonus += 0.25;
      }
      continue;
    }
    if (tokSquash.length >= 5) {
      const bestSim = Math.max(
        ...hayWords
          .map((w) => diceSimilarity(tokSquash, squashPhoneticKey(w)))
          .concat([0])
      );
      if (bestSim >= 0.72) {
        matched += 0.85;
      }
    }
  }
  if (matched < tokens.length * 0.8) {
    return 0;
  }
  return matched * 10 + exactPhraseBonus;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 3500): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function lookupIndianPincode(pincode: string): Promise<PlaceSuggestionItem[]> {
  if (!BLUEPRINT_LIMITS.PINCODE_PATTERN.test(pincode)) return [];
  const cached = pincodeLookupCache.get(pincode);
  if (cached) return cached;

  const dirMatches: PlaceSuggestionItem[] = KNOWN_INDIA_PLACES.filter((p) => p.pincode === pincode).map(
    (p) => ({
      id: p.id,
      primaryName: p.primaryName,
      secondaryLabel: p.secondaryLabel,
      fullLabel: p.fullLabel,
      city: p.city,
      area: p.area,
      state: p.state,
      pincode: p.pincode,
      lat: p.lat,
      lng: p.lng,
      source: 'directory',
      isApproximate: true,
    })
  );

  // Use bundled India Post All India Pincode Directory FIRST (PIN centroids -> require confirmation)
  const offlineMatches: PlaceSuggestionItem[] = lookupOfflinePincode(pincode, 12).map((item) => ({
    ...item,
    isApproximate: true,
  }));

  const localResults: PlaceSuggestionItem[] = [...dirMatches];
  for (const off of offlineMatches) {
    const already = localResults.some(
      (r) =>
        normalizePlaceText(r.area) === normalizePlaceText(off.area) ||
        normalizePlaceText(r.primaryName) === normalizePlaceText(off.primaryName)
    );
    if (!already && isWithinIndiaBounds(off.lat, off.lng)) {
      localResults.push(off);
    }
  }

  if (localResults.length > 0 && isWithinIndiaBounds(localResults[0].lat, localResults[0].lng)) {
    if (pincodeLookupCache.size > 400) {
      pincodeLookupCache.clear();
    }
    pincodeLookupCache.set(pincode, localResults);
    return localResults;
  }

  // Fallback to online providers (rate-limited Nominatim & India Post API) only when offline directory lacks valid entry
  if (!allowOnlineNominatim() && !allowOnlinePostalApi()) {
    return localResults;
  }

  let pinLat = localResults[0]?.lat ?? 0;
  let pinLng = localResults[0]?.lng ?? 0;
  let osmCity = localResults[0]?.city ?? '';
  let osmState = localResults[0]?.state ?? '';

  const [osmArr, postJson] = await Promise.all([
    (async () => {
      if (!allowOnlineNominatim()) return [];
      try {
        const params = new URLSearchParams({
          postalcode: pincode,
          countrycodes: 'in',
          format: 'jsonv2',
          limit: '3',
          addressdetails: '1',
        });
        const res = await fetchNominatimRateLimited(
          `${NOMINATIM_URL}/search?${params.toString()}`,
          3500
        );
        if (!res.ok) return [];
        return (await res.json()) as Array<{
          lat?: string;
          lon?: string;
          display_name?: string;
          address?: Record<string, string>;
        }>;
      } catch {
        return [];
      }
    })(),
    (async () => {
      if (!allowOnlinePostalApi()) return [];
      try {
        const postRes = await fetchWithTimeout(
          `${POSTAL_API_URL}/pincode/${pincode}`,
          { headers: { 'User-Agent': 'KaamSetu/1.0 (local-work-bridge)' } },
          3800
        );
        if (!postRes.ok) return [];
        return (await postRes.json()) as Array<{
          Status?: string;
          PostOffice?: Array<{
            Name?: string;
            Block?: string;
            Division?: string;
            District?: string;
            State?: string;
          }>;
        }>;
      } catch {
        return [];
      }
    })(),
  ]);

  if (osmArr[0]) {
    const lat = Number(osmArr[0].lat);
    const lng = Number(osmArr[0].lon);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      pinLat = lat;
      pinLng = lng;
    }
    const addr = osmArr[0].address || {};
    osmCity = addr.city || addr.town || addr.state_district || addr.county || osmCity;
    osmState = addr.state || osmState;
  }

  const offices = postJson?.[0]?.Status === 'Success' ? postJson[0].PostOffice || [] : [];
  if ((!pinLat || !pinLng) && offices[0]) {
    const firstOffice = offices[0];
    const officeCandidates = [
      [firstOffice.Name, firstOffice.Block && firstOffice.Block !== 'NA' ? firstOffice.Block : '', firstOffice.District, firstOffice.State, 'India'],
      [firstOffice.Block && firstOffice.Block !== 'NA' ? firstOffice.Block : firstOffice.Name, firstOffice.District, firstOffice.State, 'India'],
      [firstOffice.District, firstOffice.State, 'India'],
      [firstOffice.Division, firstOffice.State, 'India'],
    ];
    for (const parts of officeCandidates) {
      const candidateStr = parts.filter(Boolean).join(', ');
      if (!candidateStr) continue;
      const geo = await geocodeAddress(candidateStr);
      if (geo && isWithinIndiaBounds(geo.lat, geo.lng)) {
        pinLat = geo.lat;
        pinLng = geo.lng;
        break;
      }
    }
  }

  const results: PlaceSuggestionItem[] = [...localResults];
  if (pinLat && pinLng) {
    offices.slice(0, 10).forEach((po, idx) => {
      const poName = clampString(po.Name, 60);
      const district = clampString(
        (po.Block && po.Block !== 'NA' && po.Block !== po.District ? `${po.Block} (${po.District})` : po.District) || osmCity,
        BLUEPRINT_LIMITS.CITY_MAX
      );
      const cleanCity = clampString(po.District || osmCity, BLUEPRINT_LIMITS.CITY_MAX);
      const state = clampString(po.State || osmState, 50);
      if (!poName) return;
      const already = results.some(
        (r) =>
          r.area.toLowerCase().includes(poName.toLowerCase()) ||
          r.primaryName.toLowerCase().includes(poName.toLowerCase())
      );
      if (!already) {
        results.push({
          id: `pin_${pincode}_${idx}`,
          primaryName: `${poName}, ${cleanCity || district}`,
          secondaryLabel: `${state} · PIN ${pincode}`,
          fullLabel: `${poName}, ${cleanCity || district}, ${state} ${pincode}`.slice(
            0,
            BLUEPRINT_LIMITS.LOCATION_LABEL_MAX
          ),
          city: cleanCity || district,
          area: poName,
          state,
          pincode,
          lat: pinLat,
          lng: pinLng,
          source: 'indiapost',
          isApproximate: true,
        });
      }
    });
  }

  if (results.length === 0 && pinLat && pinLng && (osmCity || offices[0]?.District)) {
    const fallbackCity = osmCity || clampString(offices[0]?.District, BLUEPRINT_LIMITS.CITY_MAX);
    const fallbackState = osmState || clampString(offices[0]?.State, 50) || 'India';
    results.push({
      id: `pin_${pincode}_center`,
      primaryName: `${fallbackCity} (${pincode})`,
      secondaryLabel: `${fallbackState} · PIN ${pincode}`,
      fullLabel: `${fallbackCity}, ${fallbackState} ${pincode}`,
      city: fallbackCity,
      area: `${fallbackCity} Market`,
      state: fallbackState,
      pincode,
      lat: pinLat,
      lng: pinLng,
      source: 'osm',
      isApproximate: true,
    });
  }

  if (pincodeLookupCache.size > 400) {
    pincodeLookupCache.clear();
  }
  if (results.length > 0) {
    pincodeLookupCache.set(pincode, results);
  }
  return results;
}

async function queryPhotonIndia(
  queryStr: string,
  limit = 6,
  biasLat = 23.2,
  biasLon = 79.9
): Promise<PlaceSuggestionItem[]> {
  if (!allowOnlinePhoton()) return [];
  try {
    const params = new URLSearchParams({
      q: queryStr,
      limit: String(limit),
      lang: 'en',
      lat: String(biasLat),
      lon: String(biasLon),
    });
    const res = await fetchWithTimeout(
      `${PHOTON_URL}/api/?${params.toString()}`,
      { headers: { 'User-Agent': 'KaamSetu/1.0 (local-work-bridge)' } },
      3500
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      features?: Array<{
        geometry?: { coordinates?: [number, number] };
        properties?: {
          osm_id?: number;
          name?: string;
          street?: string;
          locality?: string;
          district?: string;
          city?: string;
          town?: string;
          village?: string;
          county?: string;
          state?: string;
          postcode?: string;
          countrycode?: string;
        };
      }>;
    };
    const items: PlaceSuggestionItem[] = [];
    for (const f of data.features || []) {
      const coords = f.geometry?.coordinates;
      const p = f.properties || {};
      if (!coords || coords.length < 2) continue;
      const lng = Number(coords[0]);
      const lat = Number(coords[1]);
      if (!isWithinIndiaBounds(lat, lng)) continue;
      if (p.countrycode && p.countrycode.toUpperCase() !== 'IN') continue;

      const city = clampString(p.city || p.town || p.county || p.district || p.village || '', BLUEPRINT_LIMITS.CITY_MAX);
      const area = clampString(p.name || p.locality || p.street || city || queryStr, BLUEPRINT_LIMITS.AREA_MAX);
      const state = clampString(p.state || '', 50);
      const postcode = clampString((p.postcode || '').replace(/\D/g, ''), BLUEPRINT_LIMITS.PINCODE_MAX);
      const primaryName = clampString(
        [area, p.locality && p.locality !== area ? p.locality : ''].filter(Boolean).join(', '),
        80,
        queryStr
      );
      const secondaryLabel = [city || p.district, state, postcode].filter(Boolean).join(', ');
      const fullLabel = clampString(
        [primaryName, city && !primaryName.includes(city) ? city : '', state, postcode].filter(Boolean).join(', '),
        BLUEPRINT_LIMITS.LOCATION_LABEL_MAX
      );
      items.push({
        id: `photon_${p.osm_id || `${lat.toFixed(4)}_${lng.toFixed(4)}`}`,
        primaryName,
        secondaryLabel,
        fullLabel,
        city: city || area,
        area,
        state,
        pincode: postcode,
        lat,
        lng,
        source: 'osm',
      });
    }
    return items;
  } catch {
    return [];
  }
}

async function resolveIndianLandmarkWithGemini(
  rawQuery: string,
  cityHint: string,
  pincodeHint: string,
  stateHint = ''
): Promise<PlaceSuggestionItem | null> {
  if (!process.env.GEMINI_API_KEY) return null;
  const resolvedHintState = resolveHintState(cityHint, stateHint);
  try {
    const ai = getAiClient();
    const hintStr = [
      cityHint && `City/Town hint: ${cityHint}`,
      resolvedHintState && `State hint: ${stateHint || resolvedHintState}`,
      pincodeHint && `PIN code hint: ${pincodeHint}`,
    ]
      .filter(Boolean)
      .join('. ');
    const response = await generateWithFallback(ai, MODEL_NAME, {
      contents: `Resolve this Indian locality, mohalla, club, chowk, landmark, or phonetic spelling to its real official Indian place details.
Query: "${rawQuery}"
${hintStr}
If it is a joined or phonetic spelling (like "goriyaribag" -> "Goriyari Bagh, Ramgarh Cantt", "miloni club" -> "Miloni Club / Milanee Club, Ramgarh Cantt"), return the proper standardized names and accurate coordinates in India. Set found=false if unrecognizable${resolvedHintState ? ` or if no match exists inside ${stateHint || resolvedHintState}` : ''}.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            found: { type: Type.BOOLEAN },
            area: { type: Type.STRING },
            city: { type: Type.STRING },
            state: { type: Type.STRING },
            pincode: { type: Type.STRING },
            lat: { type: Type.NUMBER },
            lng: { type: Type.NUMBER },
          },
          required: ['found', 'area', 'city', 'state', 'pincode', 'lat', 'lng'],
        },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      found?: boolean;
      area?: string;
      city?: string;
      state?: string;
      pincode?: string;
      lat?: number;
      lng?: number;
    };
    if (!parsed.found) return null;
    const area = clampString(parsed.area, BLUEPRINT_LIMITS.AREA_MAX);
    const city = clampString(parsed.city || cityHint, BLUEPRINT_LIMITS.CITY_MAX);
    const state = clampString(parsed.state, 50);
    const pincode = clampString((parsed.pincode || pincodeHint).replace(/\D/g, ''), BLUEPRINT_LIMITS.PINCODE_MAX);
    if (!area || !city) return null;
    if (resolvedHintState && !isSameIndiaState(state, resolvedHintState)) {
      return null;
    }

    // Try refining coordinates against deterministic providers, but STILL mark as approximate/Gemini
    const offlineRefined =
      searchOfflinePincodeDirectory(`${area}, ${city}`, city, pincode, 1, stateHint || state)[0] ||
      (BLUEPRINT_LIMITS.PINCODE_PATTERN.test(pincode) ? lookupOfflinePincode(pincode, 1)[0] : undefined);
    const verifiedPhoton = !offlineRefined
      ? await queryPhotonIndia(`${area}, ${city}, ${state}`, 1)
      : [];
    const verifiedOsm =
      !offlineRefined && !verifiedPhoton[0]
        ? await geocodeAddress(`${area}, ${city}, ${state}, India`, cityHint, stateHint)
        : null;

    let lat = Number(parsed.lat);
    let lng = Number(parsed.lng);
    if (
      offlineRefined &&
      isWithinIndiaBounds(offlineRefined.lat, offlineRefined.lng) &&
      (!resolvedHintState || isSameIndiaState(offlineRefined.state, resolvedHintState))
    ) {
      lat = offlineRefined.lat;
      lng = offlineRefined.lng;
    } else if (
      verifiedPhoton[0] &&
      (!resolvedHintState || !verifiedPhoton[0].state || isSameIndiaState(verifiedPhoton[0].state, resolvedHintState))
    ) {
      lat = verifiedPhoton[0].lat;
      lng = verifiedPhoton[0].lng;
    } else if (verifiedOsm && isWithinIndiaBounds(verifiedOsm.lat, verifiedOsm.lng)) {
      lat = verifiedOsm.lat;
      lng = verifiedOsm.lng;
    } else if (!isWithinIndiaBounds(lat, lng)) {
      const cityGeo = await geocodeAddress(`${city}, ${state}, India`, cityHint, stateHint);
      if (!cityGeo || !isWithinIndiaBounds(cityGeo.lat, cityGeo.lng)) return null;
      lat = cityGeo.lat;
      lng = cityGeo.lng;
    }

    const secondaryLabel = [city, state, pincode].filter(Boolean).join(', ');
    const fullLabel = clampString([area, city, state, pincode].filter(Boolean).join(', '), BLUEPRINT_LIMITS.LOCATION_LABEL_MAX);
    return {
      id: `ai_geo_${squashPhoneticKey(area)}_${squashPhoneticKey(city)}`,
      primaryName: area,
      secondaryLabel,
      fullLabel,
      city,
      area,
      state,
      pincode,
      lat,
      lng,
      source: 'gemini',
      isApproximate: true,
    };
  } catch {
    return null;
  }
}

async function autocompleteIndiaPlaces(
  rawQuery: string,
  cityHint = '',
  limit = 10,
  pincodeHint = '',
  stateHint = ''
): Promise<PlaceSuggestionItem[]> {
  const q = rawQuery.trim().slice(0, 140);
  if (q.length < 2) return [];

  const cappedLimit = Math.max(1, Math.min(12, limit));
  const resolvedHintState = resolveHintState(cityHint, stateHint);
  const cacheKey = `${normalizePlaceText(q)}|${normalizePlaceText(cityHint)}|${resolvedHintState}|${pincodeHint}|${cappedLimit}`;
  const cached = placesAutocompleteCache.get(cacheKey);
  if (cached) return cached;

  const matchesHintState = (candidateState: string): boolean => {
    if (!resolvedHintState) return true;
    return Boolean(candidateState) && isSameIndiaState(candidateState, resolvedHintState);
  };

  // 1. Check if query contains a 6-digit PIN code (uses offline India PIN directory first)
  const pinMatch = q.match(/\b([1-9][0-9]{5})\b/);
  let pinResults: PlaceSuggestionItem[] = [];
  if (pinMatch) {
    pinResults = await lookupIndianPincode(pinMatch[1]);
    if (stateHint.trim() && resolvedHintState) {
      pinResults = pinResults.filter((item) => matchesHintState(item.state));
    }
  }

  // 2. Score curated Indian landmarks + phonetic alias matching (handles joined/phonetic words like goriyaribag / miloni club)
  const normQuery = normalizePlaceText(q);
  const squashQuery = squashPhoneticKey(q);
  const queryTokens = normQuery
    .split(' ')
    .filter((t) => t.length >= 2 || /^\d+$/.test(t));

  const scoredDir: Array<{ item: PlaceSuggestionItem; score: number }> = [];
  for (const p of KNOWN_INDIA_PLACES) {
    if (!matchesHintState(p.state)) continue;
    const aliasText = (p.aliases || []).join(' ');
    const rawHay = `${p.primaryName} ${p.area} ${p.city} ${p.state} ${p.pincode} ${p.fullLabel} ${aliasText}`;
    const hay = normalizePlaceText(rawHay);
    const haySquash = squashPhoneticKey(rawHay);
    let score = scoreTokensAgainstHaystack(queryTokens, hay, haySquash);
    if (
      score === 0 &&
      squashQuery.length >= 4 &&
      (haySquash.includes(squashQuery) ||
        (p.aliases || []).some((a) => diceSimilarity(squashQuery, squashPhoneticKey(a)) >= 0.72))
    ) {
      score = 18;
    }
    if (score > 0) {
      if (cityHint && hay.includes(normalizePlaceText(cityHint))) {
        score += 4;
      }
      if (pincodeHint && p.pincode === pincodeHint) {
        score += 4;
      }
      if (normalizePlaceText(p.primaryName).startsWith(normQuery) || (p.aliases || []).some((a) => squashPhoneticKey(a) === squashQuery)) {
        score += 6;
      }
      scoredDir.push({
        score,
        item: {
          id: p.id,
          primaryName: p.primaryName,
          secondaryLabel: p.secondaryLabel,
          fullLabel: p.fullLabel,
          city: p.city,
          area: p.area,
          state: p.state,
          pincode: p.pincode,
          lat: p.lat,
          lng: p.lng,
          source: 'directory',
          isApproximate: true,
        },
      });
    }
  }
  scoredDir.sort((a, b) => b.score - a.score);

  // 3. Query bundled offline All-India Post PIN directory FIRST (supports both plain locality & combined "Vastrapur 380015" + city/state/PIN filtering)
  const textWithoutPin = pinMatch
    ? q.replace(/\b[1-9][0-9]{5}\b/g, ' ').trim()
    : q;
  const hasCombinedTextAndPin = Boolean(pinMatch && textWithoutPin.length >= 2);
  const offlineDirItems: PlaceSuggestionItem[] =
    !pinMatch || hasCombinedTextAndPin
      ? searchOfflinePincodeDirectory(q, cityHint, pincodeHint, cappedLimit, stateHint).map((item) => ({
          ...item,
          isApproximate: true,
        }))
      : [];

  // Merge local matches with city/PIN bias (for combined locality+PIN like "Vastrapur 380015", prioritize scored text+PIN matches ahead of generic PIN offices)
  const mergedLocalFirst: PlaceSuggestionItem[] = [];
  const seenKeys = new Set<string>();
  const pushUnique = (item: PlaceSuggestionItem) => {
    if (!matchesHintState(item.state)) return;
    const key = `${normalizePlaceText(item.primaryName)}|${normalizePlaceText(item.city)}`;
    const coordKey = `${item.lat.toFixed(3)}_${item.lng.toFixed(3)}_${normalizePlaceText(item.primaryName)}`;
    if (seenKeys.has(key) || seenKeys.has(coordKey)) return;
    seenKeys.add(key);
    seenKeys.add(coordKey);
    mergedLocalFirst.push(item);
  };

  if (hasCombinedTextAndPin) {
    scoredDir.forEach((s) => pushUnique(s.item));
    offlineDirItems.forEach(pushUnique);
    pinResults.forEach(pushUnique);
  } else {
    pinResults.forEach(pushUnique);
    scoredDir.forEach((s) => pushUnique(s.item));
    offlineDirItems.forEach(pushUnique);
  }

  const shouldQueryOnline =
    GEOCODING_PROVIDER !== 'offline_only' &&
    !pinMatch &&
    mergedLocalFirst.length < Math.min(4, cappedLimit);

  if (shouldQueryOnline) {
    const cityBiasMatch = cityHint
      ? KNOWN_INDIA_PLACES.find((p) => normalizePlaceText(p.city).includes(normalizePlaceText(cityHint)))
      : undefined;
    const searchWithHint = [
      q,
      cityHint && !normQuery.includes(normalizePlaceText(cityHint)) ? cityHint : '',
      stateHint && !normQuery.includes(normalizePlaceText(stateHint)) ? stateHint : '',
      pincodeHint && !q.includes(pincodeHint) ? pincodeHint : '',
    ]
      .filter(Boolean)
      .join(', ');

    const firstLocalityTerm = q.split(',')[0].trim();
    const [osmItems, photonItems, postOfficeItems] = await Promise.all([
      (async (): Promise<PlaceSuggestionItem[]> => {
        if (!allowOnlineNominatim()) return [];
        const items: PlaceSuggestionItem[] = [];
        try {
          const params = new URLSearchParams({
            format: 'jsonv2',
            limit: String(cappedLimit),
            countrycodes: 'in',
            addressdetails: '1',
            q: searchWithHint,
          });
          const res = await fetchNominatimRateLimited(
            `${NOMINATIM_URL}/search?${params.toString()}`,
            3500
          );
          if (res.ok) {
            const arr = (await res.json()) as Array<{
              place_id?: number;
              lat?: string;
              lon?: string;
              display_name?: string;
              name?: string;
              address?: Record<string, string>;
            }>;
            for (const entry of arr) {
              const lat = Number(entry.lat);
              const lng = Number(entry.lon);
              if (!isWithinIndiaBounds(lat, lng)) continue;
              const addr = entry.address || {};
              const city =
                addr.city || addr.town || addr.village || addr.state_district || addr.county || '';
              const area =
                entry.name || addr.road || addr.neighbourhood || addr.suburb || city || q;
              const state = addr.state || '';
              if (!matchesHintState(state)) continue;
              const postcode = (addr.postcode || '').replace(/\D/g, '').slice(0, 6);
              const primaryName = clampString(
                [area, addr.suburb && addr.suburb !== area ? addr.suburb : '']
                  .filter(Boolean)
                  .join(', '),
                80,
                q
              );
              const secondaryLabel = [city, state, postcode].filter(Boolean).join(', ');
              const fullLabel = clampString(
                entry.display_name || `${primaryName}, ${secondaryLabel}`,
                BLUEPRINT_LIMITS.LOCATION_LABEL_MAX
              );
              items.push({
                id: `osm_${entry.place_id || `${lat.toFixed(4)}_${lng.toFixed(4)}`}`,
                primaryName,
                secondaryLabel,
                fullLabel,
                city: clampString(city || area, BLUEPRINT_LIMITS.CITY_MAX),
                area: clampString(area, BLUEPRINT_LIMITS.AREA_MAX),
                state,
                pincode: clampString(postcode, BLUEPRINT_LIMITS.PINCODE_MAX),
                lat,
                lng,
                source: 'osm',
              });
            }
          }
        } catch {
          // non-fatal
        }
        return items;
      })(),
      queryPhotonIndia(
        searchWithHint,
        Math.min(8, cappedLimit),
        cityBiasMatch?.lat ?? 23.2,
        cityBiasMatch?.lng ?? 79.9
      ),
      (async (): Promise<Array<{ name: string; city: string; state: string; pincode: string }>> => {
        if (!allowOnlinePostalApi() || pinMatch || firstLocalityTerm.length < 3 || offlineDirItems.length > 0) {
          return [];
        }
        try {
          const res = await fetchWithTimeout(
            `${POSTAL_API_URL}/postoffice/${encodeURIComponent(firstLocalityTerm)}`,
            { headers: { 'User-Agent': 'KaamSetu/1.0 (local-work-bridge)' } },
            3200
          );
          if (!res.ok) return [];
          const json = (await res.json()) as Array<{
            Status?: string;
            PostOffice?: Array<{
              Name?: string;
              District?: string;
              State?: string;
              Pincode?: string;
            }>;
          }>;
          const list = json?.[0]?.Status === 'Success' ? json[0].PostOffice || [] : [];
          return list
            .filter((po) => po.Name && po.District && po.Pincode && matchesHintState(po.State || ''))
            .slice(0, 8)
            .map((po) => ({
              name: clampString(po.Name, BLUEPRINT_LIMITS.AREA_MAX),
              city: clampString(po.District, BLUEPRINT_LIMITS.CITY_MAX),
              state: clampString(po.State, 50),
              pincode: clampString(po.Pincode, BLUEPRINT_LIMITS.PINCODE_MAX),
            }));
        } catch {
          return [];
        }
      })(),
    ]);

    const combinedOsm = [...osmItems, ...photonItems].filter((item) => matchesHintState(item.state));

    for (const osm of combinedOsm) {
      if (!osm.pincode && pincodeHint && (!cityHint || normalizePlaceText(osm.city).includes(normalizePlaceText(cityHint)))) {
        osm.pincode = pincodeHint;
      }
      if (!osm.pincode && postOfficeItems.length > 0) {
        const match = postOfficeItems.find(
          (po) =>
            normalizePlaceText(po.city) === normalizePlaceText(osm.city) ||
            normalizePlaceText(osm.fullLabel).includes(normalizePlaceText(po.city))
        );
        if (match) {
          osm.pincode = match.pincode;
          if (!osm.secondaryLabel.includes(match.pincode)) {
            osm.secondaryLabel = [osm.secondaryLabel, `PIN ${match.pincode}`].filter(Boolean).join(' · ');
          }
        }
      }
    }

    const filteredOsm =
      queryTokens.length >= 2
        ? combinedOsm.filter((item) => {
            const raw = `${item.primaryName} ${item.secondaryLabel} ${item.fullLabel}`;
            return scoreTokensAgainstHaystack(queryTokens, normalizePlaceText(raw), squashPhoneticKey(raw)) > 0;
          })
        : combinedOsm;

    (filteredOsm.length > 0 ? filteredOsm : combinedOsm).forEach(pushUnique);
  }

  // 4. Universal Gemini Indian Landmark / Colony Fallback when deterministic offline + online APIs find 0 matches
  if (mergedLocalFirst.length === 0 && q.length >= 3) {
    const aiPlace = await resolveIndianLandmarkWithGemini(q, cityHint, pincodeHint, stateHint);
    if (aiPlace) {
      pushUnique(aiPlace);
    }
  }

  const finalResults = mergedLocalFirst.slice(0, cappedLimit);
  if (placesAutocompleteCache.size > 400) {
    placesAutocompleteCache.clear();
  }
  if (finalResults.length > 0) {
    placesAutocompleteCache.set(cacheKey, finalResults);
  }
  return finalResults;
}

function resolveBiasCoordsForIndia(
  cityHint = '',
  pincodeHint = '',
  biasLat?: number,
  biasLng?: number,
  stateHint = ''
): { lat: number; lng: number } | null {
  if (
    typeof biasLat === 'number' &&
    typeof biasLng === 'number' &&
    isWithinIndiaBounds(biasLat, biasLng)
  ) {
    return { lat: biasLat, lng: biasLng };
  }
  const cleanPin = pincodeHint.replace(/\D/g, '');
  if (BLUEPRINT_LIMITS.PINCODE_PATTERN.test(cleanPin)) {
    const offPin = lookupOfflinePincode(cleanPin, 1)[0];
    if (offPin && isWithinIndiaBounds(offPin.lat, offPin.lng)) {
      return { lat: offPin.lat, lng: offPin.lng };
    }
  }
  const cleanCity = cityHint.trim();
  if (cleanCity.length >= 2) {
    const known = KNOWN_INDIA_PLACES.find(
      (p) =>
        normalizePlaceText(p.city).includes(normalizePlaceText(cleanCity)) ||
        normalizePlaceText(cleanCity).includes(normalizePlaceText(p.city))
    );
    if (known) {
      return { lat: known.lat, lng: known.lng };
    }
    const offCity = searchOfflinePincodeDirectory(cleanCity, cleanCity, '', 1, stateHint)[0];
    if (offCity && isWithinIndiaBounds(offCity.lat, offCity.lng)) {
      return { lat: offCity.lat, lng: offCity.lng };
    }
  }
  return null;
}

async function searchGooglePlacesNew(params: {
  query: string;
  cityHint?: string;
  stateHint?: string;
  pincodeHint?: string;
  biasLat?: number;
  biasLng?: number;
  sessionToken?: string;
  limit?: number;
}): Promise<{ ok: boolean; dailyCapReached?: boolean; suggestions: PlaceSuggestionItem[] }> {
  if (!GOOGLE_MAPS_API_KEY || GEOCODING_PROVIDER === 'offline_only') {
    return { ok: false, suggestions: [] };
  }

  const q = params.query.trim().slice(0, 140);
  if (q.length < 2) return { ok: true, suggestions: [] };
  const cappedLimit = Math.max(1, Math.min(10, params.limit || 8));
  const cityHint = (params.cityHint || '').trim();
  const stateHint = (params.stateHint || '').trim();
  const pincodeHint = (params.pincodeHint || '').replace(/\D/g, '');
  const bias = resolveBiasCoordsForIndia(cityHint, pincodeHint, params.biasLat, params.biasLng, stateHint);

  const cacheKey = [
    normalizePlaceText(q),
    normalizePlaceText(cityHint),
    normalizePlaceText(stateHint),
    pincodeHint,
    bias ? `${bias.lat.toFixed(2)}_${bias.lng.toFixed(2)}` : 'none',
    cappedLimit,
  ].join('|');

  const cached = googlePlacesSearchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ok: true, suggestions: cached.suggestions };
  }

  // Global daily cap applies ONLY to uncached outbound calls to places.googleapis.com
  if (!hasGooglePlacesDailyQuota()) {
    return { ok: false, dailyCapReached: true, suggestions: [] };
  }

  try {
    const bodyPayload: Record<string, unknown> = {
      input: q,
      includedRegionCodes: ['in'],
      regionCode: 'in',
      languageCode: 'en',
    };
    if (bias) {
      bodyPayload.locationBias = {
        circle: {
          center: { latitude: bias.lat, longitude: bias.lng },
          radius: 50000.0,
        },
      };
    }
    if (
      params.sessionToken &&
      /^[A-Za-z0-9_-]{8,128}$/.test(params.sessionToken.trim())
    ) {
      bodyPayload.sessionToken = params.sessionToken.trim();
    }

    recordGooglePlacesOutboundCall();
    const res = await fetchWithTimeout(
      'https://places.googleapis.com/v1/places:autocomplete',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
          'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
          'X-Goog-FieldMask':
            'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text,suggestions.placePrediction.structuredFormat,suggestions.placePrediction.types',
        },
        body: JSON.stringify(bodyPayload),
      },
      4500
    );

    // Halt immediately without auto-retrying on 429/403/400 or upstream errors
    if (!res.ok) {
      return { ok: false, suggestions: [] };
    }

    const data = (await res.json()) as {
      suggestions?: Array<{
        placePrediction?: {
          placeId?: string;
          text?: { text?: string };
          structuredFormat?: {
            mainText?: { text?: string };
            secondaryText?: { text?: string };
          };
        };
      }>;
    };

    const items: PlaceSuggestionItem[] = [];
    for (const entry of data.suggestions || []) {
      const pred = entry.placePrediction;
      if (!pred?.placeId) continue;
      const mainText = clampString(
        pred.structuredFormat?.mainText?.text || pred.text?.text || q,
        80
      );
      const secondaryText = clampString(pred.structuredFormat?.secondaryText?.text || 'India', 120);
      const fullText = clampString(
        pred.text?.text || [mainText, secondaryText].filter(Boolean).join(', '),
        BLUEPRINT_LIMITS.LOCATION_LABEL_MAX
      );
      items.push({
        id: `gplace_${pred.placeId}`,
        placeId: pred.placeId,
        needsDetails: true,
        primaryName: mainText,
        secondaryLabel: secondaryText,
        fullLabel: fullText,
        city: cityHint,
        area: clampString(mainText, BLUEPRINT_LIMITS.AREA_MAX),
        state: '',
        pincode: '',
        lat: 0,
        lng: 0,
        source: 'google',
        isApproximate: false,
      });
      if (items.length >= cappedLimit) break;
    }

    if (items.length === 0) {
      return { ok: false, suggestions: [] };
    }

    if (googlePlacesSearchCache.size > 400) {
      googlePlacesSearchCache.clear();
    }
    googlePlacesSearchCache.set(cacheKey, {
      expiresAt: Date.now() + GOOGLE_SEARCH_CACHE_TTL_MS,
      suggestions: items,
    });
    return { ok: true, suggestions: items };
  } catch {
    return { ok: false, suggestions: [] };
  }
}

async function fetchGooglePlaceDetailsNew(params: {
  placeId: string;
  sessionToken?: string;
  fallbackLabel?: string;
  cityHint?: string;
  stateHint?: string;
  pincodeHint?: string;
}): Promise<
  | { ok: true; place: PlaceSuggestionItem; provider?: 'google' | 'fallback' }
  | { ok: false; status: number; error: string }
> {
  const cleanId = params.placeId.trim();
  if (!/^[A-Za-z0-9_-]{8,180}$/.test(cleanId)) {
    return { ok: false, status: 400, error: 'Invalid placeId.' };
  }

  const cached = googlePlaceDetailsCache.get(cleanId);
  if (cached && cached.expiresAt > Date.now()) {
    return { ok: true, place: cached.place, provider: 'google' };
  }

  const tryFallback = async (): Promise<PlaceSuggestionItem | null> => {
    const label = (params.fallbackLabel || '').trim();
    if (label.length < 2) return null;
    const auto = await autocompleteIndiaPlaces(
      label,
      params.cityHint || '',
      1,
      params.pincodeHint || '',
      params.stateHint || ''
    );
    if (auto[0]) {
      return { ...auto[0], isApproximate: true };
    }
    return null;
  };

  if (!GOOGLE_MAPS_API_KEY) {
    const fb = await tryFallback();
    if (fb) return { ok: true, place: fb, provider: 'fallback' };
    return {
      ok: false,
      status: 503,
      error: 'Google Places search is not configured on the server.',
    };
  }

  if (!hasGooglePlacesDailyQuota()) {
    const fb = await tryFallback();
    if (fb) return { ok: true, place: fb, provider: 'fallback' };
    return {
      ok: false,
      status: 429,
      error: 'Daily Google Places lookup limit reached. Please use the offline suggestions or drop the pin on the map.',
    };
  }

  try {
    const qs = new URLSearchParams({
      languageCode: 'en',
      regionCode: 'in',
    });
    if (
      params.sessionToken &&
      /^[A-Za-z0-9_-]{8,128}$/.test(params.sessionToken.trim())
    ) {
      qs.set('sessionToken', params.sessionToken.trim());
    }

    recordGooglePlacesOutboundCall();
    const res = await fetchWithTimeout(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(cleanId)}?${qs.toString()}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
          'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
          'X-Goog-FieldMask': 'id,displayName,formattedAddress,location,addressComponents',
        },
      },
      4500
    );

    if (!res.ok) {
      const fb = await tryFallback();
      if (fb) return { ok: true, place: fb, provider: 'fallback' };
      return {
        ok: false,
        status: res.status === 429 ? 429 : 502,
        error: 'Could not load place details right now. Please select another suggestion or drop the pin manually.',
      };
    }

    const data = (await res.json()) as {
      id?: string;
      displayName?: { text?: string };
      formattedAddress?: string;
      location?: { latitude?: number; longitude?: number };
      addressComponents?: Array<{
        longText?: string;
        shortText?: string;
        types?: string[];
      }>;
    };

    const lat = Number(data.location?.latitude);
    const lng = Number(data.location?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !isWithinIndiaBounds(lat, lng)) {
      return {
        ok: false,
        status: 422,
        error: 'Selected place is outside India service bounds.',
      };
    }

    const comps = Array.isArray(data.addressComponents) ? data.addressComponents : [];
    const pickComp = (types: string[]) =>
      comps.find((c) => Array.isArray(c.types) && types.some((t) => c.types!.includes(t)))
        ?.longText || '';

    let area = clampString(
      pickComp(['sublocality_level_1', 'sublocality_level_2', 'sublocality', 'neighborhood']) ||
        data.displayName?.text ||
        '',
      BLUEPRINT_LIMITS.AREA_MAX
    );
    const city = clampString(
      pickComp(['locality', 'administrative_area_level_3', 'administrative_area_level_2']) || area,
      BLUEPRINT_LIMITS.CITY_MAX
    );
    const state = clampString(pickComp(['administrative_area_level_1']), 50);
    let pincode = clampString(pickComp(['postal_code']).replace(/\D/g, ''), BLUEPRINT_LIMITS.PINCODE_MAX);
    if (!BLUEPRINT_LIMITS.PINCODE_PATTERN.test(pincode)) {
      const nearest = findNearestOfflinePincode(lat, lng, 8);
      pincode = nearest?.pincode || '';
    }
    if (!area) area = city;

    const primaryName = clampString(data.displayName?.text || area || city, 80);
    const secondaryLabel = [city, state, pincode].filter(Boolean).join(', ');
    const fullLabel = clampString(
      data.formattedAddress || [primaryName, secondaryLabel].filter(Boolean).join(', '),
      BLUEPRINT_LIMITS.LOCATION_LABEL_MAX
    );

    const place: PlaceSuggestionItem = {
      id: `gplace_${data.id || cleanId}`,
      placeId: data.id || cleanId,
      needsDetails: false,
      primaryName,
      secondaryLabel,
      fullLabel,
      city,
      area,
      state,
      pincode,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      source: 'google',
      isApproximate: false,
    };

    if (googlePlaceDetailsCache.size > 400) {
      googlePlaceDetailsCache.clear();
    }
    googlePlaceDetailsCache.set(cleanId, {
      expiresAt: Date.now() + GOOGLE_DETAILS_CACHE_TTL_MS,
      place,
    });
    return { ok: true, place, provider: 'google' };
  } catch {
    const fb = await tryFallback();
    if (fb) return { ok: true, place: fb, provider: 'fallback' };
    return {
      ok: false,
      status: 502,
      error: 'Could not load place details right now. Please drop the pin on the map manually.',
    };
  }
}

const ALLOWED_MAPS_LINK_HOSTS = new Set([
  'maps.app.goo.gl',
  'goo.gl',
  'www.google.com',
  'google.com',
  'maps.google.com',
  'www.google.co.in',
  'google.co.in',
  'maps.google.co.in',
]);

function isAllowedGoogleMapsUrl(parsed: URL, isRedirectHop = false): boolean {
  const host = parsed.hostname.toLowerCase();
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
  if (parsed.username || parsed.password) return false;
  if (parsed.port && parsed.port !== '443' && parsed.port !== '80') return false;
  if (!ALLOWED_MAPS_LINK_HOSTS.has(host)) return false;

  if (!isRedirectHop) {
    if (host === 'goo.gl' && !parsed.pathname.startsWith('/maps')) {
      return false;
    }
    if ((host === 'www.google.com' || host === 'google.com' || host === 'www.google.co.in' || host === 'google.co.in') && !parsed.pathname.startsWith('/maps')) {
      return false;
    }
  }
  return true;
}

function parseLatLngPair(raw: string): { lat: number; lng: number } | null {
  const m = raw.match(/(-?\d{1,2}\.\d{3,})\s*(?:,|%2C)\s*\+?(-?\d{1,3}\.\d{3,})/i);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null;
  }
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

function extractCoordinatesFromMapsString(rawText: string): { lat: number; lng: number } | null {
  if (!rawText) return null;
  const decoded = (() => {
    try {
      return decodeURIComponent(rawText);
    } catch {
      return rawText;
    }
  })();

  // Prefer exact place pin (!3dLAT!4dLNG) over map viewport center (@LAT,LNG)
  for (const text of [rawText, decoded]) {
    const pinMatch = text.match(/!3d(-?\d{1,2}\.\d{3,})!4d(-?\d{1,3}\.\d{3,})/);
    if (pinMatch) {
      const pair = parseLatLngPair(`${pinMatch[1]},${pinMatch[2]}`);
      if (pair) return pair;
    }
  }

  for (const text of [rawText, decoded]) {
    const atMatch = text.match(/@(-?\d{1,2}\.\d{3,}),\s*(-?\d{1,3}\.\d{3,})/);
    if (atMatch) {
      const pair = parseLatLngPair(`${atMatch[1]},${atMatch[2]}`);
      if (pair) return pair;
    }
  }

  for (const text of [rawText, decoded]) {
    const qMatch = text.match(/[?&](?:q|query|ll|center|sll|destination)=([^&#]+)/i);
    if (qMatch) {
      const pair = parseLatLngPair(qMatch[1]);
      if (pair) return pair;
    }
  }

  for (const text of [rawText, decoded]) {
    const pathMatch = text.match(/\/maps\/(?:search|place)\/([^/?#]+)/i);
    if (pathMatch) {
      const pair = parseLatLngPair(pathMatch[1]);
      if (pair) return pair;
    }
  }

  return null;
}

async function resolveGoogleMapsLink(rawUrl: string): Promise<{
  ok: true;
  lat: number;
  lng: number;
  resolvedUrl: string;
} | {
  ok: false;
  status: number;
  error: string;
}> {
  const cleaned = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(cleaned.startsWith('http://') ? cleaned.replace('http://', 'https://') : cleaned);
  } catch {
    return {
      ok: false,
      status: 400,
      error: 'Please paste a valid Google Maps link (e.g. https://maps.app.goo.gl/...).',
    };
  }

  if (!isAllowedGoogleMapsUrl(parsed, false)) {
    return {
      ok: false,
      status: 400,
      error: 'Only Google Maps links (maps.app.goo.gl or google.com/maps) are supported.',
    };
  }

  // Check if initial URL already contains exact coordinates (e.g. full google.com/maps link)
  const directCoords = extractCoordinatesFromMapsString(parsed.toString());
  if (directCoords) {
    return {
      ok: true,
      lat: directCoords.lat,
      lng: directCoords.lng,
      resolvedUrl: parsed.toString(),
    };
  }

  // Follow redirects manually on allowlisted Google hosts (max 6 hops)
  let currentUrl = parsed.toString();
  for (let hop = 0; hop < 6; hop += 1) {
    let currentParsed: URL;
    try {
      currentParsed = new URL(currentUrl);
    } catch {
      break;
    }
    if (!isAllowedGoogleMapsUrl(currentParsed, true)) {
      return {
        ok: false,
        status: 400,
        error: 'Google Maps link redirected to an unsupported domain.',
      };
    }

    const res = await fetchWithTimeout(
      currentUrl,
      {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; KaamSetu/1.0)',
          Accept: 'text/html,application/xhtml+xml,*/*',
        },
      },
      5000
    );

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) break;
      const nextUrl = new URL(location, currentUrl).toString();
      const nextCoords = extractCoordinatesFromMapsString(nextUrl);
      if (nextCoords) {
        return {
          ok: true,
          lat: nextCoords.lat,
          lng: nextCoords.lng,
          resolvedUrl: nextUrl,
        };
      }
      currentUrl = nextUrl;
      continue;
    }

    const htmlSlice = (await res.text().catch(() => '')).slice(0, 120_000);
    const htmlCoords = extractCoordinatesFromMapsString(htmlSlice);
    if (htmlCoords) {
      return {
        ok: true,
        lat: htmlCoords.lat,
        lng: htmlCoords.lng,
        resolvedUrl: currentUrl,
      };
    }

    const ogCenterMatch = htmlSlice.match(/center=(-?\d{1,2}\.\d{3,})(?:,|%2C)(-?\d{1,3}\.\d{3,})/i);
    if (ogCenterMatch) {
      const pair = parseLatLngPair(`${ogCenterMatch[1]},${ogCenterMatch[2]}`);
      if (pair) {
        return {
          ok: true,
          lat: pair.lat,
          lng: pair.lng,
          resolvedUrl: currentUrl,
        };
      }
    }

    const metaRefreshMatch = htmlSlice.match(/http-equiv=["']?refresh["']?[^>]*content=["'][^"']*url=([^"'>\s]+)/i);
    if (metaRefreshMatch?.[1]) {
      const refreshUrl = metaRefreshMatch[1].replace(/&amp;/g, '&');
      const refreshCoords = extractCoordinatesFromMapsString(refreshUrl);
      if (refreshCoords) {
        return {
          ok: true,
          lat: refreshCoords.lat,
          lng: refreshCoords.lng,
          resolvedUrl: refreshUrl,
        };
      }
      currentUrl = new URL(refreshUrl, currentUrl).toString();
      continue;
    }
    break;
  }

  return {
    ok: false,
    status: 422,
    error:
      'Could not find map coordinates in that link. Please paste a direct Google Maps shop link or drag the pin on the map.',
  };
}

function handleGeminiError(err: unknown, res: Response): void {
  const status = (err as { status?: number })?.status;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  console.error('Gemini API error:', msg);
  if (status === 504 || lower.includes('timed out')) {
    res.status(504).json({
      error: 'AI helper timed out. You can continue filling or editing the fields manually.',
    });
    return;
  }
  if (
    !process.env.GEMINI_API_KEY ||
    (lower.includes('gemini_api_key') && lower.includes('not configured'))
  ) {
    res.status(503).json({
      error:
        'AI helper is unavailable right now. Please enter or edit details manually.',
    });
    return;
  }
  if (
    status === 402 ||
    lower.includes('prepayment credits') ||
    lower.includes('credits are depleted') ||
    lower.includes('"code":402')
  ) {
    res.status(402).json({
      error:
        'AI credits are depleted right now. You can continue filling the form manually.',
    });
    return;
  }
  if (
    status === 403 ||
    status === 401 ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid')
  ) {
    res.status(status === 403 ? 403 : 400).json({
      error:
        'AI helper is currently unavailable. Please enter or edit the details manually.',
    });
    return;
  }
  if (status === 404 || lower.includes('not_found')) {
    res.status(404).json({
      error:
        'AI model is currently unavailable. Please fill or edit the fields manually.',
    });
    return;
  }
  if (status === 429 || lower.includes('429') || lower.includes('resource_exhausted')) {
    res.status(429).json({
      error:
        'AI helper is busy right now. Please wait a moment or fill the fields manually.',
    });
    return;
  }
  res.status(502).json({
    error: 'Could not reach AI helper right now. You can continue using the manual form.',
  });
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);

  // Larger JSON limit strictly for short voice audio uploads
  app.post(
    '/api/ai/transcribe-audio',
    express.json({ limit: '6mb' }),
    optionalAuthAndRateLimit,
    async (req: AuthedRequest, res: Response) => {
      try {
        const audioBase64 =
          typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
        const rawMime =
          typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'audio/webm';
        const mimeType = /^audio\/[a-z0-9.+-]+$/i.test(rawMime.split(';')[0])
          ? rawMime.split(';')[0]
          : 'audio/webm';
        const lang: LanguageCode = VALID_LANGS.includes(req.body?.language)
          ? req.body.language
          : 'en';

        if (!audioBase64 || audioBase64.length < 100) {
          res.status(400).json({ error: 'No spoken audio captured. Please speak clearly.' });
          return;
        }

        const ai = getAiClient();
        const response = await generateWithFallback(ai, TRANSCRIBE_MODEL, {
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: audioBase64,
                },
              },
              {
                text: `Transcribe the spoken audio accurately. Preferred context language: ${LANG_NAMES[lang]} (speaker may use Hindi, Hinglish, Marathi, Bengali, Tamil, or English). Return only the spoken words.`,
              },
            ],
          },
        });

        const text = clampString(response.text, 600);
        if (!text) {
          res.status(422).json({
            error: 'Could not hear clear words. Please speak closer to the microphone or type below.',
          });
          return;
        }

        res.json({ text });
      } catch (err) {
        handleGeminiError(err, res);
      }
    }
  );

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Server-side Gemini TTS (Read-Aloud for Voice Assistant & Job Cards)
  app.post('/api/ai/speak', optionalAuthAndRateLimit, async (req: AuthedRequest, res: Response) => {
    try {
      const text = clampString(req.body?.text, 450);
      const lang: LanguageCode = VALID_LANGS.includes(req.body?.language)
        ? req.body.language
        : 'en';

      if (!text) {
        res.status(400).json({ error: 'Text is required for speech output.' });
        return;
      }

      const ttsAi = getTtsClient();
      const response = await withServerAiTimeout(
        ttsAi.models.generateContent({
          model: TTS_MODEL,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text,
                  speechMetadata: {
                    style: `Clear, friendly Indian local assistant speaking in ${LANG_NAMES[lang]}`,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        })
      );

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'Voice playback unavailable right now.' });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
      });
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // Google-Assistant-style Guided Form Auto-Fill Assistant (works for Job Post & Registration/Profile)
  app.post(
    '/api/ai/assistant-form',
    optionalAuthAndRateLimit,
    async (req: AuthedRequest, res: Response) => {
      try {
        const mode = req.body?.mode === 'profile' ? 'profile' : 'job_post';
        const message = clampString(req.body?.message, 700);
        const lang: LanguageCode = VALID_LANGS.includes(req.body?.language)
          ? req.body.language
          : 'en';
        const todayDate = BLUEPRINT_LIMITS.DATE_PATTERN.test(req.body?.todayDate)
          ? String(req.body.todayDate)
          : computeLocalDate(0);
        const currentDraft =
          req.body?.currentDraft && typeof req.body.currentDraft === 'object'
            ? (req.body.currentDraft as Record<string, unknown>)
            : {};
        const historyArr = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];

        if (message.length < 2) {
          res.status(400).json({ error: 'Please speak or type your details.' });
          return;
        }

        const ai = getAiClient();

        if (mode === 'job_post') {
          const response = await generateWithFallback(ai, MODEL_NAME, {
            contents: `Today's date is ${todayDate}.
Current job form draft JSON (already filled by user—preserve untouched fields):
${JSON.stringify(currentDraft)}

Recent assistant turns:
${JSON.stringify(historyArr)}

User's latest voice/text message:
"${message}"

Task:
1. Extract ONLY the fields newly mentioned, implied, or changed by the user's latest message (for example "loading work" -> category/title/description; "XYZ" -> title/description; "add 2 days" or "2 days" -> numberOfDays: 2, scheduleType: "date_range", endDate computed from currentDraft.workDate or todayDate).
2. OMIT fields that the user did NOT mention in this message so existing values in currentDraft stay untouched. Never invent fake shop names, cities, or phone numbers.
3. Accept partial or incomplete inputs gracefully without demanding all fields at once.
4. List any still-empty core fields in missingFields (title, shopName, description, wageAmount, city, area) and reply in 1-2 short warm sentences in ${LANG_NAMES[lang]} confirming what was filled.`,
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              systemInstruction: `You are KaamSetu's friendly incremental voice/text form assistant for Indian shopkeepers.
Speak in simple everyday ${LANG_NAMES[lang]} (max 2 short sentences so it reads aloud cleanly).
Extract ONLY fields mentioned or updated in the user's latest message (partial inputs are great—for instance "XYZ" sets title="XYZ" and description if empty; "add 2 days" updates numberOfDays=2 and scheduleType="date_range"). Do NOT repeat unchanged currentDraft fields or invent placeholder shop names/cities.`,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  reply: { type: Type.STRING },
                  title: { type: Type.STRING },
                  shopName: { type: Type.STRING },
                  description: { type: Type.STRING },
                  category: { type: Type.STRING, enum: VALID_CATEGORIES },
                  subCategory: { type: Type.STRING },
                  wageAmount: { type: Type.NUMBER },
                  wageType: { type: Type.STRING, enum: VALID_WAGE_TYPES },
                  scheduleType: { type: Type.STRING, enum: VALID_SCHEDULES },
                  workDate: { type: Type.STRING },
                  endDate: { type: Type.STRING },
                  numberOfDays: { type: Type.INTEGER },
                  shiftHours: { type: Type.STRING },
                  city: { type: Type.STRING },
                  area: { type: Type.STRING },
                  pincode: { type: Type.STRING },
                  workersNeeded: { type: Type.INTEGER },
                  contactPhone: { type: Type.STRING },
                  missingFields: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  isComplete: { type: Type.BOOLEAN },
                },
                required: ['reply', 'missingFields', 'isComplete'],
              },
            },
          });

          const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
          const patch: Record<string, unknown> = {};

          const title = clampString(parsed.title, BLUEPRINT_LIMITS.JOB_TITLE_MAX);
          if (title) patch.title = title;
          const shopName = clampString(parsed.shopName, BLUEPRINT_LIMITS.SHOP_NAME_MAX);
          if (shopName) patch.shopName = shopName;
          const description = clampString(parsed.description, BLUEPRINT_LIMITS.JOB_DESC_MAX);
          if (description) patch.description = description;
          if (VALID_CATEGORIES.includes(parsed.category as JobCategory)) {
            patch.category = parsed.category;
          }
          const subCategory = clampString(parsed.subCategory, BLUEPRINT_LIMITS.SUBCATEGORY_MAX);
          if (subCategory) patch.subCategory = subCategory;
          const wageRaw = Number(parsed.wageAmount);
          if (Number.isFinite(wageRaw) && wageRaw > 0 && wageRaw <= BLUEPRINT_LIMITS.WAGE_MAX) {
            patch.wageAmount = Math.round(wageRaw);
          }
          if (VALID_WAGE_TYPES.includes(parsed.wageType as WageType)) {
            patch.wageType = parsed.wageType;
          }
          if (VALID_SCHEDULES.includes(parsed.scheduleType as ScheduleType)) {
            patch.scheduleType = parsed.scheduleType;
          }
          if (BLUEPRINT_LIMITS.DATE_PATTERN.test(String(parsed.workDate || ''))) {
            patch.workDate = String(parsed.workDate);
          }
          const daysRaw = Math.round(Number(parsed.numberOfDays));
          if (
            Number.isInteger(daysRaw) &&
            daysRaw >= 1 &&
            daysRaw <= BLUEPRINT_LIMITS.WORK_DAYS_MAX
          ) {
            patch.numberOfDays = daysRaw;
            if (daysRaw > 1) {
              patch.scheduleType = 'date_range';
              const startD = String(patch.workDate || currentDraft.workDate || todayDate);
              if (BLUEPRINT_LIMITS.DATE_PATTERN.test(String(parsed.endDate || ''))) {
                patch.endDate = String(parsed.endDate);
              } else if (BLUEPRINT_LIMITS.DATE_PATTERN.test(startD)) {
                patch.endDate = addDaysToYyyyMmDd(startD, daysRaw - 1);
              }
            } else if (!patch.scheduleType) {
              patch.scheduleType = 'today';
            }
          } else if (BLUEPRINT_LIMITS.DATE_PATTERN.test(String(parsed.endDate || ''))) {
            patch.endDate = String(parsed.endDate);
          }
          const shiftHours = clampString(parsed.shiftHours, BLUEPRINT_LIMITS.SHIFT_HOURS_MAX);
          if (shiftHours) patch.shiftHours = shiftHours;
          const city = clampString(parsed.city, BLUEPRINT_LIMITS.CITY_MAX);
          if (city) patch.city = city;
          const area = clampString(parsed.area, BLUEPRINT_LIMITS.AREA_MAX);
          if (area) patch.area = area;
          const pincode = clampString(parsed.pincode, BLUEPRINT_LIMITS.PINCODE_MAX).replace(/\D/g, '');
          if (BLUEPRINT_LIMITS.PINCODE_PATTERN.test(pincode)) {
            patch.pincode = pincode;
          }
          const workersRaw = Math.round(Number(parsed.workersNeeded));
          if (
            Number.isInteger(workersRaw) &&
            workersRaw >= 1 &&
            workersRaw <= BLUEPRINT_LIMITS.WORKERS_NEEDED_MAX
          ) {
            patch.workersNeeded = workersRaw;
          }
          const contactPhone = clampString(parsed.contactPhone, BLUEPRINT_LIMITS.PHONE_MAX);
          if (contactPhone.replace(/\D/g, '').length >= 7) {
            patch.contactPhone = contactPhone;
          }

          const effectiveCity = String(patch.city || currentDraft.city || '').trim();
          const effectiveArea = String(patch.area || currentDraft.area || '').trim();
          if ((patch.city || patch.area || patch.pincode) && (effectiveArea || effectiveCity || patch.pincode)) {
            const suggestions = await autocompleteIndiaPlaces(
              [effectiveArea, effectiveCity, patch.pincode || ''].filter(Boolean).join(', '),
              effectiveCity,
              1,
              typeof patch.pincode === 'string' ? patch.pincode : ''
            );
            if (suggestions[0]) {
              patch.lat = suggestions[0].lat;
              patch.lng = suggestions[0].lng;
              patch.locationLabel = suggestions[0].fullLabel;
              patch.locationApproximate = true;
              patch.locationSource = suggestions[0].source;
              if (!patch.pincode && suggestions[0].pincode) {
                patch.pincode = suggestions[0].pincode;
              }
            } else {
              let geo =
                effectiveArea && effectiveCity
                  ? await geocodeAddress(`${effectiveArea}, ${effectiveCity}`, effectiveCity)
                  : null;
              if (!geo && effectiveCity) {
                geo = await geocodeAddress(effectiveCity, effectiveCity);
              }
              if (geo) {
                patch.lat = geo.lat;
                patch.lng = geo.lng;
                patch.locationLabel = geo.label;
                patch.locationApproximate = true;
                patch.locationSource = geo.source || 'gemini';
              }
            }
          }

          const mergedCheck = {
            title: String(patch.title || currentDraft.title || '').trim(),
            shopName: String(patch.shopName || currentDraft.shopName || '').trim(),
            description: String(patch.description || currentDraft.description || '').trim(),
            wageAmount: Number(patch.wageAmount || currentDraft.wageAmount || 0),
            city: effectiveCity,
            area: effectiveArea,
          };
          const computedMissing: string[] = [];
          if (mergedCheck.title.length < 3) computedMissing.push('title');
          if (!mergedCheck.shopName) computedMissing.push('shopName');
          if (mergedCheck.description.length < 10) computedMissing.push('description');
          if (!(mergedCheck.wageAmount > 0)) computedMissing.push('wageAmount');
          if (mergedCheck.city.length < 2) computedMissing.push('city');
          if (mergedCheck.area.length < 2) computedMissing.push('area');

          const modelMissing = Array.isArray(parsed.missingFields)
            ? parsed.missingFields.map((f) => clampString(f, 40)).filter(Boolean)
            : [];
          const combinedMissing = Array.from(new Set([...computedMissing, ...modelMissing])).slice(
            0,
            8
          );

          res.json({
            reply: clampString(parsed.reply, 600, 'Details updated in your form.'),
            jobPatch: patch,
            missingFields: combinedMissing,
            isComplete: computedMissing.length === 0 && Boolean(parsed.isComplete),
          });
          return;
        }

        // mode === 'profile'
        const response = await generateWithFallback(ai, MODEL_NAME, {
          contents: `Current user registration/profile draft JSON:
${JSON.stringify(currentDraft)}

Recent assistant turns:
${JSON.stringify(historyArr)}

User's latest voice/text message:
"${message}"

Extract or update ONLY newly mentioned/changed registration details (displayName, role: 'worker'|'shopper', phone, city, area, preferredCategory, skills). Keep existing values untouched. Reply warmly in ${LANG_NAMES[lang]} (2 short sentences) saying what was filled and asking for any missing required fields (name, phone number, city).`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: `You are KaamSetu's friendly voice registration assistant helping Indian workers and shopkeepers fill their profile without typing hassle.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: { type: Type.STRING },
                displayName: { type: Type.STRING },
                role: { type: Type.STRING, enum: ['worker', 'shopper'] },
                phone: { type: Type.STRING },
                city: { type: Type.STRING },
                area: { type: Type.STRING },
                preferredCategory: { type: Type.STRING, enum: VALID_CATEGORIES },
                skills: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                missingFields: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                isComplete: { type: Type.BOOLEAN },
              },
              required: ['reply', 'missingFields', 'isComplete'],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
        const patch: Record<string, unknown> = {};
        const displayName = clampString(parsed.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
        if (displayName) patch.displayName = displayName;
        if (parsed.role === 'worker' || parsed.role === 'shopper') {
          patch.role = parsed.role;
        }
        const phone = clampString(parsed.phone, BLUEPRINT_LIMITS.PHONE_MAX);
        if (phone.replace(/\D/g, '').length >= 7) {
          patch.phone = phone;
        }
        const city = clampString(parsed.city, BLUEPRINT_LIMITS.CITY_MAX);
        if (city) patch.city = city;
        const area = clampString(parsed.area, BLUEPRINT_LIMITS.AREA_MAX);
        if (area) patch.area = area;
        if (VALID_CATEGORIES.includes(parsed.preferredCategory as JobCategory)) {
          patch.preferredCategory = parsed.preferredCategory;
        }
        if (Array.isArray(parsed.skills)) {
          const skills = parsed.skills
            .map((s) => clampString(s, BLUEPRINT_LIMITS.SKILL_MAX_LEN))
            .filter(Boolean)
            .slice(0, BLUEPRINT_LIMITS.SKILLS_MAX_COUNT);
          if (skills.length > 0) patch.skills = skills;
        }

        res.json({
          reply: clampString(parsed.reply, 600, 'Profile details updated.'),
          profilePatch: patch,
          missingFields: Array.isArray(parsed.missingFields)
            ? parsed.missingFields.map((f) => clampString(f, 40)).filter(Boolean).slice(0, 6)
            : [],
          isComplete: Boolean(parsed.isComplete),
        });
      } catch (err) {
        handleGeminiError(err, res);
      }
    }
  );

  // 1. Voice/Text -> Partial / Incremental Structured Job Post Quick-Fill
  app.post('/api/ai/parse-job', requireAuthAndRateLimit, async (req: AuthedRequest, res: Response) => {
    try {
      const rawText = clampString(req.body?.text, 800);
      const lang: LanguageCode = VALID_LANGS.includes(req.body?.language)
        ? req.body.language
        : 'en';
      const defaultCity = clampString(req.body?.defaultCity, BLUEPRINT_LIMITS.CITY_MAX, '');
      const todayDate = BLUEPRINT_LIMITS.DATE_PATTERN.test(req.body?.todayDate)
        ? String(req.body.todayDate)
        : computeLocalDate(0);
      const currentDraft =
        req.body?.currentDraft && typeof req.body.currentDraft === 'object'
          ? (req.body.currentDraft as Record<string, unknown>)
          : {};

      if (rawText.length < 2) {
        res.status(400).json({ error: 'Please enter a few characters describing the work.' });
        return;
      }

      const ai = getAiClient();
      const response = await generateWithFallback(ai, MODEL_NAME, {
        contents: `Today's date is ${todayDate}. Default city hint: "${defaultCity}".
Existing form draft (preserve fields not updated below):
${JSON.stringify(currentDraft)}

Shopkeeper input (may be partial or incremental like "XYZ", "loading 800", or "add 2 days", in Hindi, Hinglish, Marathi, Bengali, Tamil, or English):
"${rawText}"

Extract ONLY fields confidently mentioned or implied in this input so they merge cleanly onto the existing form boxes. Write any text fields in ${LANG_NAMES[lang]} using clear words. Omit fields not mentioned so prior boxes are not overwritten.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You extract partial or complete fields for local shop job postings in India. Return ONLY fields mentioned or clearly implied by the input (omit unmentioned fields so existing form fields remain untouched). Accept even brief partial inputs cleanly. For multi-day phrases like "2 days" or "add 2 days", set numberOfDays and scheduleType="date_range". Never invent shop names, cities, or phone numbers.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Short clear job title if mentioned' },
              shopName: { type: Type.STRING, description: 'Shop or business name if mentioned' },
              description: { type: Type.STRING, description: 'Simple work description if mentioned' },
              category: {
                type: Type.STRING,
                enum: VALID_CATEGORIES,
              },
              subCategory: { type: Type.STRING, description: 'Specific work sub-type if mentioned' },
              wageAmount: { type: Type.NUMBER, description: 'Numeric wage in INR (>0) if mentioned' },
              wageType: {
                type: Type.STRING,
                enum: VALID_WAGE_TYPES,
              },
              scheduleType: {
                type: Type.STRING,
                enum: VALID_SCHEDULES,
              },
              workDate: { type: Type.STRING, description: 'YYYY-MM-DD resolved from todayDate if mentioned' },
              endDate: { type: Type.STRING, description: 'YYYY-MM-DD if date range mentioned' },
              numberOfDays: { type: Type.INTEGER, description: 'Number of days if multi-day work mentioned (1-90)' },
              shiftHours: { type: Type.STRING, description: 'Working hours if mentioned' },
              city: { type: Type.STRING },
              area: { type: Type.STRING, description: 'Market or neighborhood area if mentioned' },
              pincode: { type: Type.STRING, description: '6-digit Indian PIN code if mentioned' },
              workersNeeded: { type: Type.INTEGER, description: 'Number of helpers needed (1-50) if mentioned' },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      const result: Record<string, unknown> = {};

      const title = clampString(parsed.title, BLUEPRINT_LIMITS.JOB_TITLE_MAX);
      if (title) result.title = title;
      const shopName = clampString(parsed.shopName, BLUEPRINT_LIMITS.SHOP_NAME_MAX);
      if (shopName) result.shopName = shopName;
      const description = clampString(parsed.description, BLUEPRINT_LIMITS.JOB_DESC_MAX);
      if (description) result.description = description;

      if (VALID_CATEGORIES.includes(parsed.category as JobCategory)) {
        result.category = parsed.category;
      }
      const subCategory = clampString(parsed.subCategory, BLUEPRINT_LIMITS.SUBCATEGORY_MAX);
      if (subCategory) result.subCategory = subCategory;

      const wageRaw = Number(parsed.wageAmount);
      if (Number.isFinite(wageRaw) && wageRaw > 0 && wageRaw <= BLUEPRINT_LIMITS.WAGE_MAX) {
        result.wageAmount = Math.round(wageRaw);
      }
      if (VALID_WAGE_TYPES.includes(parsed.wageType as WageType)) {
        result.wageType = parsed.wageType;
      }

      if (VALID_SCHEDULES.includes(parsed.scheduleType as ScheduleType)) {
        result.scheduleType = parsed.scheduleType;
      }
      if (BLUEPRINT_LIMITS.DATE_PATTERN.test(String(parsed.workDate || ''))) {
        result.workDate = String(parsed.workDate);
      }

      const daysRaw = Math.round(Number(parsed.numberOfDays));
      if (
        Number.isInteger(daysRaw) &&
        daysRaw >= 1 &&
        daysRaw <= BLUEPRINT_LIMITS.WORK_DAYS_MAX
      ) {
        result.numberOfDays = daysRaw;
        if (daysRaw > 1) {
          result.scheduleType = 'date_range';
          const startD = String(result.workDate || currentDraft.workDate || todayDate);
          result.endDate = BLUEPRINT_LIMITS.DATE_PATTERN.test(String(parsed.endDate || ''))
            ? String(parsed.endDate)
            : addDaysToYyyyMmDd(startD, daysRaw - 1);
        } else if (!result.scheduleType) {
          result.scheduleType = 'today';
        }
      } else if (BLUEPRINT_LIMITS.DATE_PATTERN.test(String(parsed.endDate || ''))) {
        result.endDate = String(parsed.endDate);
      }

      const shiftHours = clampString(parsed.shiftHours, BLUEPRINT_LIMITS.SHIFT_HOURS_MAX);
      if (shiftHours) result.shiftHours = shiftHours;

      const city = clampString(parsed.city, BLUEPRINT_LIMITS.CITY_MAX);
      if (city) result.city = city;
      const area = clampString(parsed.area, BLUEPRINT_LIMITS.AREA_MAX);
      if (area) result.area = area;
      const pincodeRaw = clampString(parsed.pincode, BLUEPRINT_LIMITS.PINCODE_MAX).replace(/\D/g, '');
      if (BLUEPRINT_LIMITS.PINCODE_PATTERN.test(pincodeRaw)) {
        result.pincode = pincodeRaw;
      }

      const workersRaw = Math.round(Number(parsed.workersNeeded));
      if (
        Number.isInteger(workersRaw) &&
        workersRaw >= 1 &&
        workersRaw <= BLUEPRINT_LIMITS.WORKERS_NEEDED_MAX
      ) {
        result.workersNeeded = workersRaw;
      }

      const effectiveCity = String(result.city || currentDraft.city || defaultCity || '').trim();
      const effectiveArea = String(result.area || currentDraft.area || '').trim();
      if ((result.city || result.area || result.pincode) && (effectiveArea || effectiveCity || result.pincode)) {
        const suggestions = await autocompleteIndiaPlaces(
          [effectiveArea, effectiveCity, result.pincode || ''].filter(Boolean).join(', '),
          effectiveCity,
          1,
          typeof result.pincode === 'string' ? result.pincode : ''
        );
        let geo: GeoPointResult | null = suggestions[0]
          ? {
              lat: suggestions[0].lat,
              lng: suggestions[0].lng,
              label: suggestions[0].fullLabel,
              source: suggestions[0].source,
              isApproximate: true,
            }
          : effectiveArea && effectiveCity
            ? await geocodeAddress(`${effectiveArea}, ${effectiveCity}`, effectiveCity)
            : null;
        if (!geo && effectiveCity) {
          geo = await geocodeAddress(effectiveCity, effectiveCity);
        }
        if (geo) {
          result.lat = geo.lat;
          result.lng = geo.lng;
          result.locationLabel = geo.label;
          result.locationApproximate = true;
          result.locationSource = geo.source || 'gemini';
          if (!result.pincode && suggestions[0]?.pincode) {
            result.pincode = suggestions[0].pincode;
          }
        }
      }

      res.json({ job: result });
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // Google Places API (New) proxy with dedicated higher rate limit, global daily cap, India restriction, TTL cache, and state-safe fallback
  app.post(
    '/api/places-search',
    placesAuthAndRateLimit,
    async (req: AuthedRequest, res: Response) => {
      const query = clampString(req.body?.query, 140);
      const cityHint = clampString(req.body?.cityHint, 60);
      const stateHint = clampString(req.body?.stateHint, 60);
      const pincodeHint = clampString(req.body?.pincodeHint, 10).replace(/\D/g, '');
      const biasLat = req.body?.biasLat !== undefined ? Number(req.body.biasLat) : undefined;
      const biasLng = req.body?.biasLng !== undefined ? Number(req.body.biasLng) : undefined;
      const sessionToken = clampString(req.body?.sessionToken, 128);
      const limit = Number(req.body?.limit) || 8;

      if (query.length < 2) {
        res.json({ suggestions: [], provider: 'fallback' });
        return;
      }

      const googleRes = await searchGooglePlacesNew({
        query,
        cityHint,
        stateHint,
        pincodeHint,
        biasLat,
        biasLng,
        sessionToken,
        limit,
      });

      if (googleRes.ok && googleRes.suggestions.length > 0) {
        res.json({ suggestions: googleRes.suggestions, provider: 'google' });
        return;
      }

      const fallbackSuggestions = await autocompleteIndiaPlaces(
        query,
        cityHint,
        limit,
        pincodeHint,
        stateHint
      );
      res.json({
        suggestions: fallbackSuggestions,
        provider: 'fallback',
        ...(googleRes.dailyCapReached ? { dailyCapReached: true } : {}),
      });
    }
  );

  // Google Places API (New) Place Details proxy (dedicated rate limit, daily cap, and label fallback)
  app.post(
    '/api/place-details',
    placesAuthAndRateLimit,
    async (req: AuthedRequest, res: Response) => {
      const placeId = clampString(req.body?.placeId, 180);
      const sessionToken = clampString(req.body?.sessionToken, 128);
      const fallbackLabel = clampString(req.body?.fallbackLabel, 180);
      const cityHint = clampString(req.body?.cityHint, 60);
      const stateHint = clampString(req.body?.stateHint, 60);
      const pincodeHint = clampString(req.body?.pincodeHint, 10).replace(/\D/g, '');
      if (!placeId) {
        res.status(400).json({ error: 'placeId is required.' });
        return;
      }

      const result = await fetchGooglePlaceDetailsNew({
        placeId,
        sessionToken,
        fallbackLabel,
        cityHint,
        stateHint,
        pincodeHint,
      });
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ place: result.place, provider: result.provider || 'google' });
    }
  );

  // Google Maps share/short link coordinate resolver (SSRF-safe redirect follow + reverse geocode label)
  app.post(
    '/api/resolve-maps-link',
    optionalAuthAndRateLimit,
    async (req: AuthedRequest, res: Response) => {
      const url = clampString(req.body?.url, 600);
      if (!url) {
        res.status(400).json({ error: 'Please paste a Google Maps link first.' });
        return;
      }

      try {
        const resolved = await resolveGoogleMapsLink(url);
        if (!resolved.ok) {
          res.status(resolved.status).json({ error: resolved.error });
          return;
        }
        const geo = await reverseGeocodePoint(resolved.lat, resolved.lng);
        res.json({
          lat: resolved.lat,
          lng: resolved.lng,
          label: geo.label,
          city: geo.city,
          area: geo.area,
          state: geo.state,
          pincode: geo.pincode,
          resolvedUrl: resolved.resolvedUrl,
          source: 'google',
          isApproximate: false,
        });
      } catch {
        res.status(422).json({
          error:
            'Could not find map coordinates in that link. Please paste a direct Google Maps shop link or drag the pin on the map.',
        });
      }
    }
  );

  // Progressive Place Autocomplete & PIN Code Lookup across India (legacy + offline/OSM route)
  app.post(
    '/api/places-autocomplete',
    optionalAuthAndRateLimit,
    async (req: AuthedRequest, res: Response) => {
      const query = clampString(req.body?.query, 140);
      const cityHint = clampString(req.body?.cityHint, 60);
      const stateHint = clampString(req.body?.stateHint, 60);
      const pincodeHint = clampString(req.body?.pincodeHint, 10).replace(/\D/g, '');
      const limit = Number(req.body?.limit) || 10;
      if (query.length < 2) {
        res.json({ suggestions: [] });
        return;
      }
      const suggestions = await autocompleteIndiaPlaces(
        query,
        cityHint,
        limit,
        pincodeHint,
        stateHint
      );
      res.json({ suggestions });
    }
  );

  app.post(
    '/api/pincode',
    optionalAuthAndRateLimit,
    async (req: AuthedRequest, res: Response) => {
      const pincode = clampString(req.body?.pincode, 10).replace(/\D/g, '');
      if (!BLUEPRINT_LIMITS.PINCODE_PATTERN.test(pincode)) {
        res.status(400).json({ error: 'Please enter a valid 6-digit Indian PIN code.' });
        return;
      }
      const suggestions = await lookupIndianPincode(pincode);
      res.json({ suggestions });
    }
  );

  // Server-side Geocoding & Reverse Geocoding (supports signed-out Work Board area lookup)
  app.post('/api/geocode', optionalAuthAndRateLimit, async (req: AuthedRequest, res: Response) => {
    const q = clampString(req.body?.query, 200);
    const cityHint = clampString(req.body?.cityHint, 60);
    const stateHint = clampString(req.body?.stateHint, 60);
    const pincodeHint = clampString(req.body?.pincodeHint, 10).replace(/\D/g, '');
    if (q.length < 2) {
      res.status(400).json({ error: 'Please enter a valid area, market, or address.' });
      return;
    }
    const auto = await autocompleteIndiaPlaces(q, cityHint, 1, pincodeHint, stateHint);
    if (auto[0]) {
      res.json({
        lat: auto[0].lat,
        lng: auto[0].lng,
        label: auto[0].fullLabel,
        city: auto[0].city,
        area: auto[0].area,
        pincode: auto[0].pincode,
        source: auto[0].source,
        isApproximate: Boolean(
          auto[0].isApproximate ||
            auto[0].source === 'gemini' ||
            auto[0].source === 'indiapost' ||
            auto[0].source === 'directory'
        ),
      });
      return;
    }
    const geo = await geocodeAddress(q, cityHint, stateHint);
    if (!geo) {
      res.status(404).json({
        error: 'Could not find that address on the map. Try adding the city name or drag the pin directly.',
      });
      return;
    }
    res.json({
      ...geo,
      isApproximate: Boolean(
        geo.isApproximate ||
          geo.source === 'gemini' ||
          geo.source === 'indiapost' ||
          geo.source === 'directory'
      ),
      source: geo.source || 'osm',
    });
  });

  app.post(
    '/api/reverse-geocode',
    optionalAuthAndRateLimit,
    async (req: AuthedRequest, res: Response) => {
      const lat = Number(req.body?.lat);
      const lng = Number(req.body?.lng);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        res.status(400).json({ error: 'Invalid coordinates.' });
        return;
      }
      const geo = await reverseGeocodePoint(lat, lng);
      res.json(geo);
    }
  );

  // 2. Voice/Text -> Worker Profile Extraction
  app.post(
    '/api/ai/parse-worker-profile',
    requireAuthAndRateLimit,
    async (req: AuthedRequest, res: Response) => {
      try {
        const rawText = clampString(req.body?.text, 600);
        if (rawText.length < 4) {
          res.status(400).json({ error: 'Please speak or type a short description of your work.' });
          return;
        }

        const ai = getAiClient();
        const response = await generateWithFallback(ai, MODEL_NAME, {
          contents: `Worker self-description (may be Hindi, Hinglish, Marathi, Bengali, Tamil, or English):
"${rawText}"

Extract the worker's skills (short tags, max 8), best matching category, city, and local area/neighborhood.`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              'You extract skills, primary job category, city, and local market area from a daily-wage worker description in India.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                skills: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Up to 8 short skill keywords',
                },
                preferredCategory: {
                  type: Type.STRING,
                  enum: VALID_CATEGORIES,
                },
                city: { type: Type.STRING },
                area: { type: Type.STRING },
              },
              required: ['skills', 'preferredCategory', 'city', 'area'],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
        const rawSkills = Array.isArray(parsed.skills) ? parsed.skills : [];
        const skills = rawSkills
          .map((s) => clampString(s, BLUEPRINT_LIMITS.SKILL_MAX_LEN))
          .filter(Boolean)
          .slice(0, BLUEPRINT_LIMITS.SKILLS_MAX_COUNT);

        const preferredCategory: JobCategory = VALID_CATEGORIES.includes(
          parsed.preferredCategory as JobCategory
        )
          ? (parsed.preferredCategory as JobCategory)
          : 'shop_helper';

        res.json({
          profile: {
            skills,
            preferredCategory,
            city: clampString(parsed.city, BLUEPRINT_LIMITS.CITY_MAX, ''),
            area: clampString(parsed.area, BLUEPRINT_LIMITS.AREA_MAX, ''),
          },
        });
      } catch (err) {
        handleGeminiError(err, res);
      }
    }
  );

  // 3. Grounded Market-Value Fair-Wage Hint
  app.post('/api/ai/wage-hint', requireAuthAndRateLimit, async (req: AuthedRequest, res: Response) => {
    try {
      const category: JobCategory = VALID_CATEGORIES.includes(req.body?.category)
        ? req.body.category
        : 'shop_helper';
      const subCategory = clampString(req.body?.subCategory, BLUEPRINT_LIMITS.SUBCATEGORY_MAX, '');
      const wageType: WageType = VALID_WAGE_TYPES.includes(req.body?.wageType)
        ? req.body.wageType
        : 'daily';
      const wageAmount = Number(req.body?.wageAmount);
      const city = clampString(req.body?.city, BLUEPRINT_LIMITS.CITY_MAX, 'Indian city');
      const shiftHours = clampString(req.body?.shiftHours, BLUEPRINT_LIMITS.SHIFT_HOURS_MAX, '9:00 AM - 6:00 PM');
      const daysRaw = Number(req.body?.numberOfDays);
      const numberOfDays = Number.isFinite(daysRaw) && daysRaw >= 1 ? Math.min(90, Math.round(daysRaw)) : 1;
      const language: LanguageCode = VALID_LANGS.includes(req.body?.language)
        ? req.body.language
        : 'en';

      if (!Number.isFinite(wageAmount) || wageAmount <= 0 || wageAmount > BLUEPRINT_LIMITS.WAGE_MAX) {
        res.status(400).json({ error: 'Invalid wage amount.' });
        return;
      }

      const benchmark = calculateMarketWageBenchmark({
        category,
        subCategory: subCategory || undefined,
        wageType,
        wageAmount,
        city,
        shiftHours,
        numberOfDays,
      });

      let hintText = `${benchmark.cityTierLabel} (${benchmark.hoursCount}h shift): Fair rate ₹${benchmark.min}–₹${benchmark.max} (recommended ₹${benchmark.recommended}).`;
      let warningText =
        benchmark.assessment === 'low'
          ? `Offered ₹${wageAmount} (~₹${benchmark.perHourEquivalent}/hr) is below typical local market pay (₹${benchmark.min}–₹${benchmark.max}).`
          : '';

      try {
        const ai = getAiClient();
        const response = await generateWithFallback(ai, MODEL_NAME, {
          contents: `Write a very short, practical wage check explanation in ${LANG_NAMES[language]} using these exact calculated Indian market figures:
- Work: ${category}${subCategory ? ` (${subCategory})` : ''}
- City: ${city} (${benchmark.cityTierLabel})
- Working hours: ${shiftHours} (${benchmark.hoursCount} hrs/day)${benchmark.isNight ? ' [Night Shift]' : ''}
- Days: ${numberOfDays}
- Pay basis: ${wageType}
- Offered wage: ₹${wageAmount} (~₹${benchmark.perHourEquivalent}/hr)
- Grounded market range: ₹${benchmark.min} to ₹${benchmark.max} (recommended ₹${benchmark.recommended})
- Assessment: ${benchmark.assessment}
Keep hintText <= 220 chars. Only include warningText if assessment is "low".`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              'Explain the provided Indian local market wage benchmark clearly and simply in the requested language without altering the numbers.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                hintText: { type: Type.STRING },
                warningText: { type: Type.STRING },
              },
              required: ['hintText', 'warningText'],
            },
          },
        });
        const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
        hintText = clampString(parsed.hintText, 260, hintText);
        if (benchmark.assessment === 'low') {
          warningText = clampString(parsed.warningText, 240, warningText);
        } else {
          warningText = '';
        }
      } catch {
        // Use grounded benchmark copy if Gemini is temporarily busy or unavailable
      }

      res.json({
        hint: {
          averageMin: benchmark.min,
          averageMax: benchmark.max,
          recommendedWage: benchmark.recommended,
          hoursCount: benchmark.hoursCount,
          cityTierLabel: benchmark.cityTierLabel,
          perHourEquivalent: benchmark.perHourEquivalent,
          totalProjectBudget: benchmark.totalProjectBudget,
          assessment: benchmark.assessment,
          hintText,
          warningText,
        },
      });
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // 4. Auto-Translate Job Posting
  app.post(
    '/api/ai/translate-job',
    requireAuthAndRateLimit,
    async (req: AuthedRequest, res: Response) => {
      try {
        const title = clampString(req.body?.title, BLUEPRINT_LIMITS.JOB_TITLE_MAX);
        const description = clampString(req.body?.description, BLUEPRINT_LIMITS.JOB_DESC_MAX);
        const shiftHours = clampString(req.body?.shiftHours, BLUEPRINT_LIMITS.SHIFT_HOURS_MAX, '');
        const targetLanguage: LanguageCode = VALID_LANGS.includes(req.body?.targetLanguage)
          ? req.body.targetLanguage
          : 'en';

        if (!title || !description) {
          res.status(400).json({ error: 'Job title and description are required.' });
          return;
        }

        const ai = getAiClient();
        const response = await generateWithFallback(ai, MODEL_NAME, {
          contents: `Translate the following local job posting into ${LANG_NAMES[targetLanguage]} using simple, natural words easy for workers to understand. Preserve numbers, timings, and rupee amounts accurately.
Title: "${title}"
Description: "${description}"
Shift Hours: "${shiftHours}"`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                shiftHours: { type: Type.STRING },
              },
              required: ['title', 'description', 'shiftHours'],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
        res.json({
          translation: {
            lang: targetLanguage,
            title: clampString(parsed.title, 150, title),
            description: clampString(parsed.description, 1500, description),
            shiftHours: clampString(parsed.shiftHours, 80, shiftHours),
          },
        });
      } catch (err) {
        handleGeminiError(err, res);
      }
    }
  );


  // Return 404 JSON for unmatched API endpoints before SPA fallback
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite Dev Middleware or Static Production Build
  if (process.env.NODE_ENV !== 'production') {
    const enableHmr = process.env.ENABLE_HMR === 'true' && process.env.DISABLE_HMR !== 'true';
    const vitePromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: true,
            hmr: enableHmr ? { server: httpServer } : false,
            ws: { server: httpServer },
            watch: enableHmr ? undefined : null,
          },
          appType: 'spa',
        })
      )
      .catch((err) => {
        console.error('Failed to initialize Vite dev middleware:', err);
        throw err;
      });

    app.use(async (req: Request, res: Response, next: NextFunction) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(`${path.sep}sw.js`)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`KaamSetu server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start KaamSetu server:', err);
  process.exit(1);
});
