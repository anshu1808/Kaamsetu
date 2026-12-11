import { JobCategory, JobPosting, ScheduleType, WageType } from '../types';

export const OFFLINE_JOBS_CACHE_NAME = 'kaamsetu-last-viewed-jobs-v1';
export const OFFLINE_JOBS_CACHE_URL = '/__offline_cache/last-viewed-jobs.json';
const LOCAL_STORAGE_FALLBACK_KEY = 'kaamsetu_last_viewed_jobs_v1';
const MAX_CACHED_JOBS = 20;

export interface CachedOfflineJob {
  id: string;
  employerId: string;
  employerName: string;
  shopName: string;
  title: string;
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
  lat?: number;
  lng?: number;
  locationLabel?: string;
  workersNeeded: number;
  showPhone: boolean;
  status: JobPosting['status'];
  viewedAt: number;
}

function toCachedSnapshot(job: JobPosting, viewedAt: number): CachedOfflineJob {
  return {
    id: job.id,
    employerId: job.employerId,
    employerName: job.employerName,
    shopName: job.shopName,
    title: job.title,
    description: job.description,
    category: job.category,
    ...(job.subCategory ? { subCategory: job.subCategory } : {}),
    wageAmount: job.wageAmount,
    wageType: job.wageType,
    scheduleType: job.scheduleType,
    workDate: job.workDate,
    ...(job.endDate ? { endDate: job.endDate } : {}),
    ...(job.numberOfDays ? { numberOfDays: job.numberOfDays } : {}),
    shiftHours: job.shiftHours,
    city: job.city,
    area: job.area,
    ...(job.pincode ? { pincode: job.pincode } : {}),
    ...(typeof job.lat === 'number' ? { lat: job.lat } : {}),
    ...(typeof job.lng === 'number' ? { lng: job.lng } : {}),
    ...(job.locationLabel ? { locationLabel: job.locationLabel } : {}),
    workersNeeded: job.workersNeeded,
    showPhone: job.showPhone,
    status: job.status,
    viewedAt,
  };
}

function readLocalFallback(): CachedOfflineJob[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { jobs?: CachedOfflineJob[] } | CachedOfflineJob[];
    if (Array.isArray(parsed)) return parsed;
    return Array.isArray(parsed?.jobs) ? parsed.jobs : [];
  } catch {
    return [];
  }
}

async function persistOfflineJobs(jobs: CachedOfflineJob[]): Promise<void> {
  const payload = { jobs: jobs.slice(0, MAX_CACHED_JOBS), updatedAt: Date.now() };
  try {
    localStorage.setItem(LOCAL_STORAGE_FALLBACK_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(OFFLINE_JOBS_CACHE_NAME);
      await cache.put(
        OFFLINE_JOBS_CACHE_URL,
        new Response(JSON.stringify(payload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    } catch {
      // ignore Cache Storage errors
    }
  }

  if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
    try {
      navigator.serviceWorker.controller.postMessage({
        type: 'CACHE_LAST_VIEWED_JOBS',
        payload,
      });
    } catch {
      // ignore postMessage errors
    }
  }
}

export async function cacheLastViewedJob(job: JobPosting): Promise<CachedOfflineJob[]> {
  if (!job || !job.id) return readLastViewedJobs();
  const existing = await readLastViewedJobs();
  const snapshot = toCachedSnapshot(job, Date.now());
  const next = [snapshot, ...existing.filter((item) => item.id !== job.id)].slice(
    0,
    MAX_CACHED_JOBS
  );
  await persistOfflineJobs(next);
  return next;
}

export async function cacheBrowsedJobsSnapshot(jobs: JobPosting[]): Promise<CachedOfflineJob[]> {
  if (!Array.isArray(jobs) || jobs.length === 0) return readLastViewedJobs();
  const existing = await readLastViewedJobs();
  const byId = new Map<string, CachedOfflineJob>();
  for (const item of existing) byId.set(item.id, item);
  const now = Date.now();
  jobs.slice(0, 10).forEach((job, idx) => {
    if (!job?.id) return;
    if (!byId.has(job.id)) {
      byId.set(job.id, toCachedSnapshot(job, now - idx));
    }
  });
  const merged = Array.from(byId.values())
    .sort((a, b) => b.viewedAt - a.viewedAt)
    .slice(0, MAX_CACHED_JOBS);
  await persistOfflineJobs(merged);
  return merged;
}

export async function readLastViewedJobs(): Promise<CachedOfflineJob[]> {
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(OFFLINE_JOBS_CACHE_NAME);
      const res = await cache.match(OFFLINE_JOBS_CACHE_URL);
      if (res) {
        const json = (await res.json()) as { jobs?: CachedOfflineJob[] };
        if (Array.isArray(json?.jobs) && json.jobs.length > 0) {
          return json.jobs;
        }
      }
    } catch {
      // fallback to localStorage
    }
  }
  return readLocalFallback();
}
