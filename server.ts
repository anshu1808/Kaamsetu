import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import {
  BLUEPRINT_LIMITS,
  JobCategory,
  LanguageCode,
  ScheduleType,
  WageType,
} from './src/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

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
const VALID_SCHEDULES: ScheduleType[] = ['today', 'tomorrow', 'day_after', 'specific_date'];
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
}

const geocodeCache = new Map<string, GeoPointResult | null>();

async function geocodeAddress(rawQuery: string): Promise<GeoPointResult | null> {
  const q = rawQuery.trim().slice(0, 200);
  if (q.length < 2) return null;
  const cacheKey = q.toLowerCase();
  if (geocodeCache.has(cacheKey)) {
    return geocodeCache.get(cacheKey) || null;
  }

  const runSearch = async (countryBias: boolean): Promise<GeoPointResult | null> => {
    const params = new URLSearchParams({
      format: 'jsonv2',
      limit: '1',
      q,
    });
    if (countryBias) params.set('countrycodes', 'in');

    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      headers: {
        'User-Agent': 'KaamSetu/1.0 (local-work-bridge)',
        'Accept-Language': 'en',
      },
    });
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
    return { lat, lng, label: shortLabel || q.slice(0, BLUEPRINT_LIMITS.LOCATION_LABEL_MAX) };
  };

  try {
    let found = await runSearch(true);
    if (!found) {
      found = await runSearch(false);
    }
    geocodeCache.set(cacheKey, found);
    return found;
  } catch {
    return null;
  }
}

async function reverseGeocodePoint(lat: number, lng: number): Promise<string> {
  try {
    const params = new URLSearchParams({
      format: 'jsonv2',
      lat: String(lat),
      lon: String(lng),
      zoom: '16',
    });
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
      headers: {
        'User-Agent': 'KaamSetu/1.0 (local-work-bridge)',
        'Accept-Language': 'en',
      },
    });
    if (!res.ok) {
      return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    }
    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        suburb?: string;
        neighbourhood?: string;
        road?: string;
        city?: string;
        town?: string;
        village?: string;
        state_district?: string;
      };
    };
    const addr = data.address;
    if (addr) {
      const parts = [
        addr.neighbourhood || addr.suburb || addr.road,
        addr.city || addr.town || addr.village || addr.state_district,
      ].filter(Boolean);
      if (parts.length > 0) {
        return parts.join(', ').slice(0, BLUEPRINT_LIMITS.LOCATION_LABEL_MAX);
      }
    }
    if (data.display_name) {
      return data.display_name
        .split(',')
        .slice(0, 3)
        .map((s) => s.trim())
        .join(', ')
        .slice(0, BLUEPRINT_LIMITS.LOCATION_LABEL_MAX);
    }
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  } catch {
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  }
}

function handleGeminiError(err: unknown, res: Response): void {
  const msg = err instanceof Error ? err.message : String(err);
  console.error('Gemini API error:', msg);
  if (msg.includes('GEMINI_API_KEY')) {
    res.status(503).json({
      error: 'Gemini API key is not set on the server. Please configure GEMINI_API_KEY in Secrets.',
    });
    return;
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    res.status(429).json({
      error: 'AI service is busy right now. Please try again in a moment or fill the form manually.',
    });
    return;
  }
  res.status(502).json({
    error: 'Could not reach AI helper right now. You can continue using the manual form.',
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  // 1. Voice/Text -> Structured Job Post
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

      if (rawText.length < 4) {
        res.status(400).json({ error: 'Please describe the work in at least a few words.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Today's date is ${todayDate}. Default city if not mentioned: "${defaultCity || 'Mumbai'}".
Shopkeeper request (may be Hindi, Hinglish, Marathi, Bengali, Tamil, or English):
"${rawText}"

Extract structured job posting fields. Write title and description in ${LANG_NAMES[lang]} using clear, simple words suitable for daily-wage workers.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You extract structured daily/hourly/monthly/festival local shop job postings in India. Infer sensible defaults when omitted (e.g. wageType=daily if per-day pay like 500-1500 is mentioned, scheduleType=tomorrow if "kal" is mentioned, shiftHours="9:00 AM - 6:00 PM" if only morning/full day is mentioned). Never invent phone numbers.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Short clear job title (3-80 chars)' },
              shopName: { type: Type.STRING, description: 'Shop or business name if mentioned, else generic like Local Shop / Godown' },
              description: { type: Type.STRING, description: 'Simple 1-3 sentence work description (15-400 chars)' },
              category: {
                type: Type.STRING,
                enum: VALID_CATEGORIES,
              },
              wageAmount: { type: Type.NUMBER, description: 'Numeric wage in INR (>0)' },
              wageType: {
                type: Type.STRING,
                enum: VALID_WAGE_TYPES,
              },
              scheduleType: {
                type: Type.STRING,
                enum: VALID_SCHEDULES,
              },
              workDate: { type: Type.STRING, description: 'YYYY-MM-DD resolved from todayDate' },
              shiftHours: { type: Type.STRING, description: 'Working hours e.g. 9:00 AM - 6:00 PM' },
              city: { type: Type.STRING },
              area: { type: Type.STRING, description: 'Market or neighborhood area' },
              workersNeeded: { type: Type.INTEGER, description: 'Number of helpers needed (1-50)' },
            },
            required: [
              'title',
              'shopName',
              'description',
              'category',
              'wageAmount',
              'wageType',
              'scheduleType',
              'workDate',
              'shiftHours',
              'city',
              'area',
              'workersNeeded',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;

      const category: JobCategory = VALID_CATEGORIES.includes(parsed.category as JobCategory)
        ? (parsed.category as JobCategory)
        : 'shop_helper';
      const wageType: WageType = VALID_WAGE_TYPES.includes(parsed.wageType as WageType)
        ? (parsed.wageType as WageType)
        : 'daily';
      const scheduleType: ScheduleType = VALID_SCHEDULES.includes(
        parsed.scheduleType as ScheduleType
      )
        ? (parsed.scheduleType as ScheduleType)
        : 'today';

      const wageRaw = Number(parsed.wageAmount);
      const wageAmount =
        Number.isFinite(wageRaw) && wageRaw > 0 && wageRaw <= BLUEPRINT_LIMITS.WAGE_MAX
          ? Math.round(wageRaw)
          : 600;

      const workersRaw = Math.round(Number(parsed.workersNeeded));
      const workersNeeded =
        Number.isInteger(workersRaw) &&
        workersRaw >= 1 &&
        workersRaw <= BLUEPRINT_LIMITS.WORKERS_NEEDED_MAX
          ? workersRaw
          : 1;

      const workDate = BLUEPRINT_LIMITS.DATE_PATTERN.test(String(parsed.workDate || ''))
        ? String(parsed.workDate)
        : todayDate;

      const city = clampString(parsed.city, BLUEPRINT_LIMITS.CITY_MAX, defaultCity || 'Mumbai');
      const area = clampString(parsed.area, BLUEPRINT_LIMITS.AREA_MAX, 'Main Market');

      // Auto-geocode extracted area + city so the pin drops on the map automatically
      let geo = await geocodeAddress(`${area}, ${city}`);
      if (!geo && city) {
        geo = await geocodeAddress(city);
      }

      const result = {
        title: clampString(parsed.title, BLUEPRINT_LIMITS.JOB_TITLE_MAX, 'Local Shop Helper'),
        shopName: clampString(parsed.shopName, BLUEPRINT_LIMITS.SHOP_NAME_MAX, 'Local Shop'),
        description: clampString(
          parsed.description,
          BLUEPRINT_LIMITS.JOB_DESC_MAX,
          rawText.slice(0, BLUEPRINT_LIMITS.JOB_DESC_MAX)
        ),
        category,
        wageAmount,
        wageType,
        scheduleType,
        workDate,
        shiftHours: clampString(
          parsed.shiftHours,
          BLUEPRINT_LIMITS.SHIFT_HOURS_MAX,
          '9:00 AM - 6:00 PM'
        ),
        city,
        area,
        workersNeeded,
        lat: geo?.lat,
        lng: geo?.lng,
        locationLabel: geo?.label,
      };

      res.json({ job: result });
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // Server-side Geocoding & Reverse Geocoding
  app.post('/api/geocode', requireAuthAndRateLimit, async (req: AuthedRequest, res: Response) => {
    const q = clampString(req.body?.query, 200);
    if (q.length < 2) {
      res.status(400).json({ error: 'Please enter a valid area, market, or address.' });
      return;
    }
    const geo = await geocodeAddress(q);
    if (!geo) {
      res.status(404).json({
        error: 'Could not find that address on the map. Try adding the city name or drag the pin directly.',
      });
      return;
    }
    res.json(geo);
  });

  app.post(
    '/api/reverse-geocode',
    requireAuthAndRateLimit,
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
      const label = await reverseGeocodePoint(lat, lng);
      res.json({ label });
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
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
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

  // 3. Fair-Wage Hint
  app.post('/api/ai/wage-hint', requireAuthAndRateLimit, async (req: AuthedRequest, res: Response) => {
    try {
      const category: JobCategory = VALID_CATEGORIES.includes(req.body?.category)
        ? req.body.category
        : 'shop_helper';
      const wageType: WageType = VALID_WAGE_TYPES.includes(req.body?.wageType)
        ? req.body.wageType
        : 'daily';
      const wageAmount = Number(req.body?.wageAmount);
      const city = clampString(req.body?.city, BLUEPRINT_LIMITS.CITY_MAX, 'Indian city');
      const language: LanguageCode = VALID_LANGS.includes(req.body?.language)
        ? req.body.language
        : 'en';

      if (!Number.isFinite(wageAmount) || wageAmount <= 0 || wageAmount > BLUEPRINT_LIMITS.WAGE_MAX) {
        res.status(400).json({ error: 'Invalid wage amount.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Evaluate this local work wage in India:
- Category: ${category}
- Pay basis: ${wageType}
- Offered wage: ₹${wageAmount}
- City: ${city}
Respond in ${LANG_NAMES[language]} using very simple words.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You provide realistic local Indian city wage benchmarks (INR) for daily-wage and shop helper work. Flag wages as "low" if noticeably below typical fair market rates for that city and pay basis, "fair" if within range, or "above_average" if generous. Keep explanations short and practical.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              averageMin: { type: Type.NUMBER },
              averageMax: { type: Type.NUMBER },
              assessment: {
                type: Type.STRING,
                enum: ['low', 'fair', 'above_average'],
              },
              hintText: { type: Type.STRING, description: 'Short range summary in user language' },
              warningText: {
                type: Type.STRING,
                description: 'Gentle warning if wage is unusually low, otherwise empty string',
              },
            },
            required: ['averageMin', 'averageMax', 'assessment', 'hintText', 'warningText'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      const minVal = Math.max(1, Math.round(Number(parsed.averageMin) || wageAmount * 0.8));
      const maxVal = Math.max(minVal, Math.round(Number(parsed.averageMax) || wageAmount * 1.2));
      const assessment = ['low', 'fair', 'above_average'].includes(String(parsed.assessment))
        ? (String(parsed.assessment) as 'low' | 'fair' | 'above_average')
        : 'fair';

      res.json({
        hint: {
          averageMin: minVal,
          averageMax: maxVal,
          assessment,
          hintText: clampString(parsed.hintText, 240, `Typical range: ₹${minVal} – ₹${maxVal}`),
          warningText: clampString(parsed.warningText, 240, ''),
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
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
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
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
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

  // Vite Dev Middleware or Static Production Build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*path}', (_req, res) => {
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

startServer();
