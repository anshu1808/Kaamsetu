import { auth } from '../firebase';
import {
  JobCategory,
  LanguageCode,
  ScheduleType,
  UserRole,
  WageType,
} from '../types';

export const AI_TIMEOUT_MS = 25_000;

export class AiRequestTimeoutError extends Error {
  constructor(
    message = 'AI helper took longer than 25 seconds. You can fill or edit the fields manually.'
  ) {
    super(message);
    this.name = 'AiRequestTimeoutError';
  }
}

export type ParsedJobDraft = AssistantJobPatch;

export interface ParsedWorkerProfileDraft {
  skills: string[];
  preferredCategory: JobCategory;
  city: string;
  area: string;
}

export interface FairWageHint {
  averageMin: number;
  averageMax: number;
  recommendedWage?: number;
  hoursCount?: number;
  cityTierLabel?: string;
  perHourEquivalent?: number;
  totalProjectBudget?: number | null;
  assessment: 'low' | 'fair' | 'above_average';
  hintText: string;
  warningText: string;
}

export type PlaceSuggestionSource =
  | 'google'
  | 'directory'
  | 'osm'
  | 'indiapost'
  | 'gemini';

export interface PlaceSuggestion {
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
  source: PlaceSuggestionSource;
  isApproximate?: boolean;
}

export interface TranslatedJobFields {
  lang: LanguageCode;
  title: string;
  description: string;
  shiftHours: string;
}

function buildManualFallbackError(rawMsg: string): Error {
  const clean = rawMsg.trim();
  if (!clean) {
    return new Error(
      'AI helper is unavailable right now. You can continue filling the fields manually.'
    );
  }
  if (/manual|enter|fill|edit/i.test(clean)) {
    return new Error(clean);
  }
  return new Error(`${clean} You can continue filling or editing the fields manually.`);
}

async function fetchJsonWithTimeout<T>(
  endpoint: string,
  headers: Record<string, string>,
  payload: unknown,
  isAiCall: boolean
): Promise<T> {
  const controller = new AbortController();
  const timeoutMs = isAiCall ? AI_TIMEOUT_MS : 15_000;
  const timer = globalThis.setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
    if (!res.ok) {
      if (isAiCall) {
        throw buildManualFallbackError(
          data.error || `AI request failed (${res.status}).`
        );
      }
      throw new Error(data.error || `Request failed (${res.status}).`);
    }
    return data;
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (isAiCall) {
        throw new AiRequestTimeoutError();
      }
      throw new Error('Request timed out after 15 seconds. Please try again.');
    }
    if (err instanceof Error) {
      if (isAiCall && !(err instanceof AiRequestTimeoutError)) {
        if (/failed to fetch|networkerror|load failed/i.test(err.message)) {
          throw new Error(
            'Could not reach AI helper right now. You can fill or edit the fields manually.'
          );
        }
        throw buildManualFallbackError(err.message);
      }
      throw err;
    }
    throw new Error('Request failed. Please try again.');
  } finally {
    globalThis.clearTimeout(timer);
  }
}

async function postAi<T>(endpoint: string, payload: unknown): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first to use AI features.');
  }
  const token = await user.getIdToken();
  return fetchJsonWithTimeout<T>(
    endpoint,
    {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    payload,
    true
  );
}

export async function aiParseJob(params: {
  text: string;
  language: LanguageCode;
  defaultCity?: string;
  todayDate: string;
  currentDraft?: Record<string, unknown>;
}): Promise<ParsedJobDraft> {
  const data = await postAi<{ job: ParsedJobDraft }>('/api/ai/parse-job', params);
  return data.job;
}

export async function aiParseWorkerProfile(params: {
  text: string;
  language: LanguageCode;
}): Promise<ParsedWorkerProfileDraft> {
  const data = await postAi<{ profile: ParsedWorkerProfileDraft }>(
    '/api/ai/parse-worker-profile',
    params
  );
  return data.profile;
}

export async function aiGetWageHint(params: {
  category: JobCategory;
  subCategory?: string;
  wageType: WageType;
  wageAmount: number;
  city: string;
  shiftHours?: string;
  numberOfDays?: number;
  language: LanguageCode;
}): Promise<FairWageHint> {
  const data = await postAi<{ hint: FairWageHint }>('/api/ai/wage-hint', params);
  return data.hint;
}

export async function aiTranslateJob(params: {
  title: string;
  description: string;
  shiftHours: string;
  targetLanguage: LanguageCode;
}): Promise<TranslatedJobFields> {
  const data = await postAi<{ translation: TranslatedJobFields }>(
    '/api/ai/translate-job',
    params
  );
  return data.translation;
}

async function postOptionalAuth<T>(
  endpoint: string,
  payload: unknown,
  isAiCall = false
): Promise<T> {
  const user = auth.currentUser;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (user) {
    const token = await user.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  return fetchJsonWithTimeout<T>(endpoint, headers, payload, isAiCall);
}

export async function autocompletePlacesClient(
  query: string,
  cityHint?: string,
  limit = 10,
  pincodeHint?: string,
  stateHint?: string
): Promise<{ suggestions: PlaceSuggestion[] }> {
  return postOptionalAuth<{ suggestions: PlaceSuggestion[] }>('/api/places-autocomplete', {
    query,
    cityHint,
    stateHint,
    limit,
    pincodeHint,
  });
}

export async function placesSearchClient(params: {
  query: string;
  cityHint?: string;
  stateHint?: string;
  pincodeHint?: string;
  biasLat?: number;
  biasLng?: number;
  sessionToken?: string;
  limit?: number;
}): Promise<{
  suggestions: PlaceSuggestion[];
  provider?: 'google' | 'fallback';
  fallbackReason?: string;
}> {
  return postOptionalAuth<{
    suggestions: PlaceSuggestion[];
    provider?: 'google' | 'fallback';
    fallbackReason?: string;
  }>('/api/places-search', params);
}

export async function placeDetailsClient(params: {
  placeId: string;
  sessionToken?: string;
  fallbackLabel?: string;
  cityHint?: string;
  stateHint?: string;
  pincodeHint?: string;
}): Promise<{ place: PlaceSuggestion; provider?: 'google' | 'fallback' }> {
  return postOptionalAuth<{ place: PlaceSuggestion; provider?: 'google' | 'fallback' }>(
    '/api/place-details',
    params
  );
}

export async function resolveMapsLinkClient(url: string): Promise<{
  lat: number;
  lng: number;
  label: string;
  city?: string;
  area?: string;
  state?: string;
  pincode?: string;
  resolvedUrl?: string;
  source?: PlaceSuggestionSource;
  isApproximate?: boolean;
}> {
  return postOptionalAuth('/api/resolve-maps-link', { url });
}

export async function lookupPincodeClient(
  pincode: string
): Promise<{ suggestions: PlaceSuggestion[] }> {
  return postOptionalAuth<{ suggestions: PlaceSuggestion[] }>('/api/pincode', {
    pincode,
  });
}

export async function geocodeAddressClient(
  query: string,
  cityHint?: string,
  pincodeHint?: string
): Promise<{
  lat: number;
  lng: number;
  label: string;
  city?: string;
  area?: string;
  pincode?: string;
  source?: PlaceSuggestionSource;
  isApproximate?: boolean;
}> {
  return postOptionalAuth<{
    lat: number;
    lng: number;
    label: string;
    city?: string;
    area?: string;
    pincode?: string;
    source?: PlaceSuggestionSource;
    isApproximate?: boolean;
  }>('/api/geocode', {
    query,
    cityHint,
    pincodeHint,
  });
}

export interface ReverseGeocodeResult {
  label: string;
  city?: string;
  area?: string;
  state?: string;
  pincode?: string;
}

export async function reverseGeocodeClient(
  lat: number,
  lng: number
): Promise<ReverseGeocodeResult> {
  return postOptionalAuth<ReverseGeocodeResult>('/api/reverse-geocode', { lat, lng });
}

export async function aiTranscribeAudio(params: {
  audioBase64: string;
  mimeType: string;
  language: LanguageCode;
}): Promise<{ text: string }> {
  return postOptionalAuth<{ text: string }>('/api/ai/transcribe-audio', params, true);
}

export async function aiSpeakText(params: {
  text: string;
  language: LanguageCode;
}): Promise<{ audioBase64: string; mimeType: string }> {
  return postOptionalAuth<{ audioBase64: string; mimeType: string }>('/api/ai/speak', params, true);
}

export interface AssistantJobPatch {
  title?: string;
  shopName?: string;
  description?: string;
  category?: JobCategory;
  subCategory?: string;
  wageAmount?: number;
  wageType?: WageType;
  scheduleType?: ScheduleType;
  workDate?: string;
  endDate?: string;
  numberOfDays?: number;
  shiftHours?: string;
  city?: string;
  area?: string;
  pincode?: string;
  workersNeeded?: number;
  contactPhone?: string;
  lat?: number;
  lng?: number;
  locationLabel?: string;
  locationApproximate?: boolean;
  locationSource?: PlaceSuggestionSource;
}

export interface AssistantProfilePatch {
  displayName?: string;
  role?: UserRole;
  phone?: string;
  city?: string;
  area?: string;
  preferredCategory?: JobCategory;
  skills?: string[];
}

export interface AssistantFormResponse {
  reply: string;
  jobPatch?: AssistantJobPatch;
  profilePatch?: AssistantProfilePatch;
  missingFields: string[];
  isComplete: boolean;
}

export async function aiAssistantFormStep(params: {
  mode: 'job_post' | 'profile';
  message: string;
  language: LanguageCode;
  todayDate: string;
  currentDraft: Record<string, unknown>;
  history: Array<{ sender: 'user' | 'assistant'; text: string }>;
}): Promise<AssistantFormResponse> {
  return postOptionalAuth<AssistantFormResponse>('/api/ai/assistant-form', params, true);
}
