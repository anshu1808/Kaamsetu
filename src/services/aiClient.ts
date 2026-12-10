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
  wageAmount: number;
  wageType: WageType;
  scheduleType: ScheduleType;
  workDate: string;
  shiftHours: string;
  city: string;
  area: string;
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
  assessment: 'low' | 'fair' | 'above_average';
  hintText: string;
  warningText: string;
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
  wageType: WageType;
  wageAmount: number;
  city: string;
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

export async function geocodeAddressClient(
  query: string
): Promise<{ lat: number; lng: number; label: string }> {
  return postAi<{ lat: number; lng: number; label: string }>('/api/geocode', {
    query,
  });
}

export async function reverseGeocodeClient(
  lat: number,
  lng: number
): Promise<{ label: string }> {
  return postAi<{ label: string }>('/api/reverse-geocode', { lat, lng });
}
