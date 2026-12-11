import { auth } from '../firebase';
import {
  JobCategory,
  LanguageCode,
  ScheduleType,
  UserRole,
  WageType,
} from '../types';

export interface ParsedJobDraft {
  title: string;
  shopName: string;
  description: string;
  category: JobCategory;
  subCategory?: string;
  wageAmount: number;
  wageType: WageType;
  scheduleType: ScheduleType;
  workDate: string;
  endDate?: string;
  numberOfDays?: number;
  shiftHours: string;
  city: string;
  area: string;
  pincode?: string;
  workersNeeded: number;
  lat?: number;
  lng?: number;
  locationLabel?: string;
}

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

export interface PlaceSuggestion {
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
  source: 'directory' | 'osm' | 'indiapost';
}

export interface TranslatedJobFields {
  lang: LanguageCode;
  title: string;
  description: string;
  shiftHours: string;
}

export interface HelperChatResponse {
  reply: string;
  safetyTips: string[];
}

async function postAi<T>(endpoint: string, payload: unknown): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first to use AI features.');
  }
  const token = await user.getIdToken();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `AI request failed (${res.status}).`);
  }
  return data;
}

export async function aiParseJob(params: {
  text: string;
  language: LanguageCode;
  defaultCity?: string;
  todayDate: string;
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

export async function aiAskHelperChat(params: {
  message: string;
  language: LanguageCode;
  role: UserRole;
  jobContext?: {
    title?: string;
    shopName?: string;
    area?: string;
    wageAmount?: number;
    wageType?: string;
    showPhone?: boolean;
  };
}): Promise<HelperChatResponse> {
  return postAi<HelperChatResponse>('/api/ai/helper-chat', params);
}

async function postOptionalAuth<T>(endpoint: string, payload: unknown): Promise<T> {
  const user = auth.currentUser;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (user) {
    const token = await user.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status}).`);
  }
  return data;
}

export async function autocompletePlacesClient(
  query: string,
  cityHint?: string,
  limit = 10,
  pincodeHint?: string
): Promise<{ suggestions: PlaceSuggestion[] }> {
  return postOptionalAuth<{ suggestions: PlaceSuggestion[] }>('/api/places-autocomplete', {
    query,
    cityHint,
    limit,
    pincodeHint,
  });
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
}> {
  return postOptionalAuth<{
    lat: number;
    lng: number;
    label: string;
    city?: string;
    area?: string;
    pincode?: string;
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
  return postOptionalAuth<{ text: string }>('/api/ai/transcribe-audio', params);
}

export async function aiSpeakText(params: {
  text: string;
  language: LanguageCode;
}): Promise<{ audioBase64: string; mimeType: string }> {
  return postOptionalAuth<{ audioBase64: string; mimeType: string }>('/api/ai/speak', params);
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
  return postOptionalAuth<AssistantFormResponse>('/api/ai/assistant-form', params);
}
