import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import fs from 'fs';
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
  lookupOfflinePincode,
  searchOfflinePincodeDirectory,
} from './server/indiaPincodeDirectory';
import { addDaysToYyyyMmDd } from './src/utils/dates';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
const FALLBACK_TEXT_MODEL = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite';
const TRANSCRIBE_MODEL = process.env.GEMINI_TRANSCRIBE_MODEL || 'gemini-3.5-transcribe';
const TTS_MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-lite-tts';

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

function isRetryableModelError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  if (
    status === 402 ||
    status === 400 ||
    status === 401 ||
    status === 403 ||
    status === 404 ||
    msg.includes('prepayment credits') ||
    msg.includes('credits are depleted') ||
    msg.includes('"code":402')
  ) {
    return false;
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
    return await ai.models.generateContent({
      model: primaryModel,
      contents: params.contents as never,
      config: params.config as never,
    });
  } catch (err) {
    if (primaryModel !== FALLBACK_TEXT_MODEL && isRetryableModelError(err)) {
      const fallbackConfig = params.config ? { ...params.config } : undefined;
      if (fallbackConfig && 'thinkingConfig' in fallbackConfig) {
        delete fallbackConfig.thinkingConfig;
      }
      return await ai.models.generateContent({
        model: FALLBACK_TEXT_MODEL,
        contents: params.contents as never,
        config: fallbackConfig as never,
      });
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

// --- Per-User Sliding Window Rate Limiter ---
const userMinuteWindow = new Map<string, number[]>();
const userHourWindow = new Map<string, number[]>();
const MAX_PER_MINUTE = 20;
const MAX_PER_HOUR = 120;

function checkRateLimit(uid: string): { allowed: boolean; retryAfterSeconds?: number } {
  const now = Date.now();
  const minCutoff = now - 60_000;
  const hourCutoff = now - 3_600_000;

  const recentMin = (userMinuteWindow.get(uid) || []).filter((ts) => ts > minCutoff);
  if (recentMin.length >= MAX_PER_MINUTE) {
    const oldest = recentMin[0];
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + 60_000 - now) / 1000)),
    };
  }

  const recentHour = (userHourWindow.get(uid) || []).filter((ts) => ts > hourCutoff);
  if (recentHour.length >= MAX_PER_HOUR) {
    const oldest = recentHour[0];
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + 3_600_000 - now) / 1000)),
    };
  }

  recentMin.push(now);
  recentHour.push(now);
  userMinuteWindow.set(uid, recentMin);
  userHourWindow.set(uid, recentHour);
  return { allowed: true };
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
  source?: 'directory' | 'osm' | 'indiapost' | 'gemini';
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
}> = [
  { keywords: ['andheri', 'mumbai'], lat: 19.1197, lng: 72.8464, label: 'Andheri West, Mumbai' },
  { keywords: ['dadar'], lat: 19.0178, lng: 72.8478, label: 'Dadar Market, Mumbai' },
  { keywords: ['bandra'], lat: 19.0596, lng: 72.8295, label: 'Bandra, Mumbai' },
  { keywords: ['mumbai', 'bombay'], lat: 19.076, lng: 72.8777, label: 'Mumbai, Maharashtra' },
  { keywords: ['karol bagh'], lat: 28.6519, lng: 77.1909, label: 'Karol Bagh, New Delhi' },
  { keywords: ['connaught', 'chandni chowk'], lat: 28.6315, lng: 77.2167, label: 'Central Delhi, Delhi' },
  { keywords: ['delhi', 'new delhi'], lat: 28.6139, lng: 77.209, label: 'New Delhi, Delhi' },
  { keywords: ['kothrud'], lat: 18.5074, lng: 73.8077, label: 'Kothrud, Pune' },
  { keywords: ['pune'], lat: 18.5204, lng: 73.8567, label: 'Pune, Maharashtra' },
  { keywords: ['koramangala'], lat: 12.9352, lng: 77.6245, label: 'Koramangala, Bengaluru' },
  { keywords: ['bengaluru', 'bangalore'], lat: 12.9716, lng: 77.5946, label: 'Bengaluru, Karnataka' },
  { keywords: ['salt lake', 'kolkata', 'calcutta'], lat: 22.5726, lng: 88.3639, label: 'Kolkata, West Bengal' },
  { keywords: ['t. nagar', 't nagar', 'chennai', 'madras'], lat: 13.0827, lng: 80.2707, label: 'Chennai, Tamil Nadu' },
  { keywords: ['hyderabad'], lat: 17.385, lng: 78.4867, label: 'Hyderabad, Telangana' },
  { keywords: ['ahmedabad'], lat: 23.0225, lng: 72.5714, label: 'Ahmedabad, Gujarat' },
  { keywords: ['jaipur'], lat: 26.9124, lng: 75.7873, label: 'Jaipur, Rajasthan' },
  { keywords: ['lucknow'], lat: 26.8467, lng: 80.9462, label: 'Lucknow, Uttar Pradesh' },
  { keywords: ['surat'], lat: 21.1702, lng: 72.8311, label: 'Surat, Gujarat' },
  { keywords: ['indore'], lat: 22.7196, lng: 75.8577, label: 'Indore, Madhya Pradesh' },
  { keywords: ['patna'], lat: 25.5941, lng: 85.1376, label: 'Patna, Bihar' },
];

function lookupFallbackIndiaLocation(rawQuery: string): GeoPointResult | null {
  const lower = rawQuery.toLowerCase();
  for (const entry of INDIAN_AREA_FALLBACKS) {
    if (entry.keywords.every((k) => lower.includes(k))) {
      return { lat: entry.lat, lng: entry.lng, label: entry.label, isApproximate: true, source: 'directory' };
    }
  }
  for (const entry of INDIAN_AREA_FALLBACKS) {
    if (entry.keywords.some((k) => lower.includes(k))) {
      return { lat: entry.lat, lng: entry.lng, label: entry.label, isApproximate: true, source: 'directory' };
    }
  }
  return null;
}

async function geocodeAddress(rawQuery: string): Promise<GeoPointResult | null> {
  const q = rawQuery.trim().slice(0, 200);
  if (q.length < 2) return null;
  const cacheKey = q.toLowerCase();
  if (geocodeCache.has(cacheKey)) {
    return geocodeCache.get(cacheKey) || null;
  }

  // 1. Check bundled All-India Post PIN directory first
  const offlineMatches = searchOfflinePincodeDirectory(q, '', '', 1);
  if (offlineMatches[0] && isWithinIndiaBounds(offlineMatches[0].lat, offlineMatches[0].lng)) {
    const res: GeoPointResult = {
      lat: offlineMatches[0].lat,
      lng: offlineMatches[0].lng,
      label: offlineMatches[0].fullLabel,
      source: 'indiapost',
      isApproximate: false,
    };
    geocodeCache.set(cacheKey, res);
    return res;
  }

  const runSearch = async (countryBias: boolean): Promise<GeoPointResult | null> => {
    if (!allowOnlineNominatim()) return null;
    const params = new URLSearchParams({
      format: 'jsonv2',
      limit: '1',
      q,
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
    }>;
    if (!arr || arr.length === 0) return null;
    const item = arr[0];
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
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
      isApproximate: false,
    };
  };

  try {
    let found = await runSearch(true);
    if (!found) {
      found = await runSearch(false);
    }
    if (!found) {
      found = lookupFallbackIndiaLocation(q);
    }
    if (geocodeCache.size > 400) {
      geocodeCache.clear();
    }
    geocodeCache.set(cacheKey, found);
    return found;
  } catch {
    return lookupFallbackIndiaLocation(q);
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
  primaryName: string;
  secondaryLabel: string;
  fullLabel: string;
  city: string;
  area: string;
  state: string;
  pincode: string;
  lat: number;
  lng: number;
  source: 'directory' | 'osm' | 'indiapost' | 'gemini';
  isApproximate?: boolean;
}

const placesAutocompleteCache = new Map<string, PlaceSuggestionItem[]>();
const pincodeLookupCache = new Map<string, PlaceSuggestionItem[]>();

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
    })
  );

  // Use bundled India Post All India Pincode Directory FIRST
  const offlineMatches: PlaceSuggestionItem[] = lookupOfflinePincode(pincode, 12).map((item) => ({
    ...item,
    isApproximate: false,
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
  pincodeHint: string
): Promise<PlaceSuggestionItem | null> {
  if (!process.env.GEMINI_API_KEY) return null;
  try {
    const ai = getAiClient();
    const hintStr = [cityHint && `City/Town hint: ${cityHint}`, pincodeHint && `PIN code hint: ${pincodeHint}`]
      .filter(Boolean)
      .join('. ');
    const response = await generateWithFallback(ai, MODEL_NAME, {
      contents: `Resolve this Indian locality, mohalla, club, chowk, landmark, or phonetic spelling to its real official Indian place details.
Query: "${rawQuery}"
${hintStr}
If it is a joined or phonetic spelling (like "goriyaribag" -> "Goriyari Bagh, Ramgarh Cantt", "miloni club" -> "Miloni Club / Milanee Club, Ramgarh Cantt"), return the proper standardized names and accurate coordinates in India. Set found=false if unrecognizable.`,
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

    // Try refining coordinates against deterministic providers, but STILL mark as approximate/Gemini
    const offlineRefined =
      searchOfflinePincodeDirectory(`${area}, ${city}`, city, pincode, 1)[0] ||
      (BLUEPRINT_LIMITS.PINCODE_PATTERN.test(pincode) ? lookupOfflinePincode(pincode, 1)[0] : undefined);
    const verifiedPhoton = !offlineRefined
      ? await queryPhotonIndia(`${area}, ${city}, ${state}`, 1)
      : [];
    const verifiedOsm =
      !offlineRefined && !verifiedPhoton[0]
        ? await geocodeAddress(`${area}, ${city}, ${state}, India`)
        : null;

    let lat = Number(parsed.lat);
    let lng = Number(parsed.lng);
    if (offlineRefined && isWithinIndiaBounds(offlineRefined.lat, offlineRefined.lng)) {
      lat = offlineRefined.lat;
      lng = offlineRefined.lng;
    } else if (verifiedPhoton[0]) {
      lat = verifiedPhoton[0].lat;
      lng = verifiedPhoton[0].lng;
    } else if (verifiedOsm && isWithinIndiaBounds(verifiedOsm.lat, verifiedOsm.lng)) {
      lat = verifiedOsm.lat;
      lng = verifiedOsm.lng;
    } else if (!isWithinIndiaBounds(lat, lng)) {
      const cityGeo = await geocodeAddress(`${city}, ${state}, India`);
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
  pincodeHint = ''
): Promise<PlaceSuggestionItem[]> {
  const q = rawQuery.trim().slice(0, 140);
  if (q.length < 2) return [];

  const cappedLimit = Math.max(1, Math.min(12, limit));
  const cacheKey = `${normalizePlaceText(q)}|${normalizePlaceText(cityHint)}|${pincodeHint}|${cappedLimit}`;
  const cached = placesAutocompleteCache.get(cacheKey);
  if (cached) return cached;

  // 1. Check if query contains a 6-digit PIN code (uses offline India PIN directory first)
  const pinMatch = q.match(/\b([1-9][0-9]{5})\b/);
  let pinResults: PlaceSuggestionItem[] = [];
  if (pinMatch) {
    pinResults = await lookupIndianPincode(pinMatch[1]);
  }

  // 2. Score curated Indian landmarks + phonetic alias matching (handles joined/phonetic words like goriyaribag / miloni club)
  const normQuery = normalizePlaceText(q);
  const squashQuery = squashPhoneticKey(q);
  const queryTokens = normQuery
    .split(' ')
    .filter((t) => t.length >= 2 || /^\d+$/.test(t));

  const scoredDir: Array<{ item: PlaceSuggestionItem; score: number }> = [];
  for (const p of KNOWN_INDIA_PLACES) {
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
        },
      });
    }
  }
  scoredDir.sort((a, b) => b.score - a.score);

  // 3. Query bundled offline All-India Post PIN directory FIRST for localities, post offices, and districts
  const offlineDirItems: PlaceSuggestionItem[] = pinMatch
    ? []
    : searchOfflinePincodeDirectory(q, cityHint, pincodeHint, cappedLimit).map((item) => ({
        ...item,
        isApproximate: false,
      }));

  // If offline PIN/directory already provides solid matches and it's a PIN search or offline-only mode, skip external calls
  const mergedLocalFirst: PlaceSuggestionItem[] = [];
  const seenKeys = new Set<string>();
  const pushUnique = (item: PlaceSuggestionItem) => {
    const key = `${normalizePlaceText(item.primaryName)}|${normalizePlaceText(item.city)}`;
    const coordKey = `${item.lat.toFixed(3)}_${item.lng.toFixed(3)}_${normalizePlaceText(item.primaryName)}`;
    if (seenKeys.has(key) || seenKeys.has(coordKey)) return;
    seenKeys.add(key);
    seenKeys.add(coordKey);
    mergedLocalFirst.push(item);
  };

  pinResults.forEach(pushUnique);
  scoredDir.forEach((s) => pushUnique(s.item));
  offlineDirItems.forEach(pushUnique);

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
            .filter((po) => po.Name && po.District && po.Pincode)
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

    const combinedOsm = [...osmItems, ...photonItems];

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
    const aiPlace = await resolveIndianLandmarkWithGemini(q, cityHint, pincodeHint);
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

function handleGeminiError(err: unknown, res: Response): void {
  const status = (err as { status?: number })?.status;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  console.error('Gemini API error:', msg);
  if (
    !process.env.GEMINI_API_KEY ||
    (lower.includes('gemini_api_key') && lower.includes('not configured'))
  ) {
    res.status(503).json({
      error:
        'Gemini API key is not set on the server. Please configure GEMINI_API_KEY in Settings > Secrets.',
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
        'AI prepayment credits on the server API key are depleted. Please update billing or select another GEMINI_API_KEY in Settings > Secrets.',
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
        'Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }
  if (status === 404 || lower.includes('not_found')) {
    res.status(404).json({
      error:
        'Requested Gemini model is currently unsupported or unavailable. Please check server model configuration.',
    });
    return;
  }
  if (status === 429 || lower.includes('429') || lower.includes('resource_exhausted')) {
    res.status(429).json({
      error:
        'AI quota or rate limit reached right now. Please wait a moment or check your billing quota in Settings > Secrets.',
    });
    return;
  }
  res.status(502).json({
    error: 'Could not reach AI helper right now. You can continue using the manual form.',
  });
}

async function startServer() {
  const app = express();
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
      const response = await ttsAi.models.generateContent({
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
      });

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
                  ? await geocodeAddress(`${effectiveArea}, ${effectiveCity}`)
                  : null;
              if (!geo && effectiveCity) {
                geo = await geocodeAddress(effectiveCity);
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
            ? await geocodeAddress(`${effectiveArea}, ${effectiveCity}`)
            : null;
        if (!geo && effectiveCity) {
          geo = await geocodeAddress(effectiveCity);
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

  // Progressive Place Autocomplete & PIN Code Lookup across India
  app.post(
    '/api/places-autocomplete',
    optionalAuthAndRateLimit,
    async (req: AuthedRequest, res: Response) => {
      const query = clampString(req.body?.query, 140);
      const cityHint = clampString(req.body?.cityHint, 60);
      const pincodeHint = clampString(req.body?.pincodeHint, 10).replace(/\D/g, '');
      const limit = Number(req.body?.limit) || 10;
      if (query.length < 2) {
        res.json({ suggestions: [] });
        return;
      }
      const suggestions = await autocompleteIndiaPlaces(query, cityHint, limit, pincodeHint);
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
    const pincodeHint = clampString(req.body?.pincodeHint, 10).replace(/\D/g, '');
    if (q.length < 2) {
      res.status(400).json({ error: 'Please enter a valid area, market, or address.' });
      return;
    }
    const auto = await autocompleteIndiaPlaces(q, cityHint, 1, pincodeHint);
    if (auto[0]) {
      res.json({
        lat: auto[0].lat,
        lng: auto[0].lng,
        label: auto[0].fullLabel,
        city: auto[0].city,
        area: auto[0].area,
        pincode: auto[0].pincode,
        source: auto[0].source,
        isApproximate: Boolean(auto[0].isApproximate || auto[0].source === 'gemini'),
      });
      return;
    }
    const geo = await geocodeAddress(q);
    if (!geo) {
      res.status(404).json({
        error: 'Could not find that address on the map. Try adding the city name or drag the pin directly.',
      });
      return;
    }
    res.json({
      ...geo,
      isApproximate: Boolean(geo.isApproximate),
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

  // 5. Multilingual Helper Chatbot
  app.post(
    '/api/ai/helper-chat',
    requireAuthAndRateLimit,
    async (req: AuthedRequest, res: Response) => {
      try {
        const message = clampString(req.body?.message, 500);
        const language: LanguageCode = VALID_LANGS.includes(req.body?.language)
          ? req.body.language
          : 'en';
        const role = req.body?.role === 'shopper' ? 'shopper' : 'worker';
        const jobContext = req.body?.jobContext as
          | {
              title?: string;
              shopName?: string;
              area?: string;
              wageAmount?: number;
              wageType?: string;
              showPhone?: boolean;
            }
          | undefined;

        if (!message) {
          res.status(400).json({ error: 'Please type or speak a question.' });
          return;
        }

        const contextNote = jobContext?.title
          ? `The user is currently viewing this job: "${clampString(
              jobContext.title,
              100
            )}" at shop "${clampString(jobContext.shopName, 100)}" in "${clampString(
              jobContext.area,
              80
            )}", pay ₹${Number(jobContext.wageAmount) || 0} (${clampString(
              jobContext.wageType,
              20
            )}), phone shown: ${Boolean(jobContext.showPhone)}.`
          : '';

        const ai = getAiClient();
        const response = await generateWithFallback(ai, MODEL_NAME, {
          contents: `User role: ${role}. ${contextNote}
User question: "${message}"
Answer in ${LANG_NAMES[language]}.`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: `You are the KaamSetu local work safety and help guide for Indian daily-wage workers and small shopkeepers.
Use very simple, warm, respectful words in the user's language.
How KaamSetu works: Workers browse jobs with clear pay/date/timing, tap "Apply for Work", or tap "Call" / "Chat". Shoppers can post work for today, tomorrow, day after, or a specific festival date.
IMPORTANT SAFETY RULES:
- Never pay any advance fee, registration fee, or deposit to get daily work.
- Never share UPI PIN, ATM PIN, or bank OTP.
- For unknown shops: meet in a public market area during daytime, confirm the exact wage and hours in KaamSetu chat first, tell a family member the shop name and address before going, and verify the shop exists when arriving.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: { type: Type.STRING, description: 'Clear 2-4 sentence answer in simple words' },
                safetyTips: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '2-3 short practical safety bullets when relevant, or empty array',
                },
              },
              required: ['reply', 'safetyTips'],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
        const tips = Array.isArray(parsed.safetyTips)
          ? parsed.safetyTips.map((t) => clampString(t, 160)).filter(Boolean).slice(0, 4)
          : [];

        res.json({
          reply: clampString(
            parsed.reply,
            1000,
            'Please check job details carefully, agree on wages in chat, and never pay any advance fee.'
          ),
          safetyTips: tips,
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
    const vitePromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: { middlewareMode: true },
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KaamSetu server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start KaamSetu server:', err);
  process.exit(1);
});
