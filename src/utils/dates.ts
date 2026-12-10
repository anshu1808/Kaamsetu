import { BLUEPRINT_LIMITS, ScheduleType } from '../types';

export function formatLocalYyyyMmDd(offsetDays = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function resolveScheduleDate(scheduleType: ScheduleType, customDate?: string): string {
  if (scheduleType === 'today') return formatLocalYyyyMmDd(0);
  if (scheduleType === 'tomorrow') return formatLocalYyyyMmDd(1);
  if (scheduleType === 'day_after') return formatLocalYyyyMmDd(2);
  if (customDate && BLUEPRINT_LIMITS.DATE_PATTERN.test(customDate)) {
    return customDate;
  }
  return formatLocalYyyyMmDd(0);
}

export function formatReadableDate(yyyyMmDd: string): string {
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(yyyyMmDd)) return yyyyMmDd;
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatWage(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}
