export type UserRole = 'worker' | 'shopper';

export type LanguageCode = 'en' | 'hi' | 'mr' | 'bn' | 'ta';

export type JobCategory =
  | 'shop_helper'
  | 'loading'
  | 'delivery'
  | 'cleaning'
  | 'festival_staff'
  | 'sales'
  | 'packaging'
  | 'kitchen'
  | 'security'
  | 'other';

export type WageType = 'daily' | 'hourly' | 'monthly' | 'festival';

export type ScheduleType =
  | 'today'
  | 'tomorrow'
  | 'day_after'
  | 'specific_date'
  | 'date_range';

export type JobStatus = 'open' | 'filled' | 'closed' | 'cancelled';

export type ApplicationStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'withdrawn'
  | 'cancelled_by_employer';

export type CancelledBy = 'worker' | 'employer';

export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  PINCODE_PATTERN: /^[1-9][0-9]{5}$/,
  GEOHASH_PATTERN: /^[0-9a-z]+$/,
  DISPLAY_NAME_MAX: 80,
  CITY_MAX: 60,
  AREA_MAX: 80,
  PINCODE_MAX: 10,
  SUBCATEGORY_MAX: 60,
  EMAIL_MAX: 160,
  PHONE_MAX: 20,
  PHONE_MIN_WHEN_SHOWN: 7,
  SKILLS_MAX_COUNT: 8,
  SKILL_MAX_LEN: 40,
  SHOP_NAME_MAX: 100,
  JOB_TITLE_MIN: 3,
  JOB_TITLE_MAX: 100,
  JOB_DESC_MIN: 10,
  JOB_DESC_MAX: 1000,
  SHIFT_HOURS_MAX: 60,
  LOCATION_LABEL_MAX: 160,
  GEOHASH_MIN: 6,
  GEOHASH_MAX: 12,
  WAGE_MAX: 500000,
  WORKERS_NEEDED_MAX: 50,
  WORK_DAYS_MAX: 90,
  DAILY_JOB_LIMIT: 5,
  APPLICATION_NOTE_MAX: 400,
  CHAT_LAST_MSG_MAX: 300,
  CHAT_MSG_MAX: 600,
  CANCEL_REASON_MAX: 200,
} as const;

export interface UserPublicProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  city: string;
  area?: string;
  preferredLanguage: LanguageCode;
  skills?: string[];
  preferredCategory?: JobCategory;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JobTranslationDoc {
  lang: LanguageCode;
  title: string;
  description: string;
  shiftHours: string;
  sourceHash: string;
  cachedBy: string;
  createdAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone: string;
  updatedAt?: unknown;
}

export interface JobContactInfo {
  jobId: string;
  employerId: string;
  contactPhone: string;
  updatedAt?: unknown;
}

export interface SavedJob {
  jobId: string;
  createdAt?: unknown;
}

export interface ArchivedJob {
  jobId: string;
  title: string;
  shopName: string;
  category: JobCategory;
  wageAmount: number;
  wageType: WageType;
  workDate: string;
  city: string;
  area: string;
  locationLabel?: string;
  createdAt?: unknown;
}

export interface DailyJobRateLimit {
  uid: string;
  windowStart: unknown;
  count: number;
  updatedAt?: unknown;
}

export interface JobPosting {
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
  workDate: string; // YYYY-MM-DD (start date)
  endDate?: string; // YYYY-MM-DD (for multi-day work)
  numberOfDays?: number; // 1..90
  shiftHours: string;
  city: string;
  area: string;
  pincode?: string;
  lat?: number;
  lng?: number;
  geohash?: string;
  locationLabel?: string;
  workersNeeded: number;
  showPhone: boolean;
  contactPhone: string;
  status: JobStatus;
  cancelReason?: string;
  cancelledBy?: CancelledBy;
  cancelledAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JobApplication {
  id: string;
  jobId: string;
  jobTitle: string;
  jobCategory?: JobCategory;
  employerId: string;
  employerName: string;
  workerId: string;
  workerName: string;
  workerPhone: string;
  workerNote: string;
  status: ApplicationStatus;
  cancelReason?: string;
  cancelledBy?: CancelledBy;
  cancelledAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatThread {
  id: string;
  jobId: string;
  jobTitle: string;
  employerId: string;
  employerName: string;
  workerId: string;
  workerName: string;
  lastMessage: string;
  lastSenderId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  messageType?: 'text' | 'system';
  createdAt?: unknown;
}
