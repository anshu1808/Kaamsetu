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

export function addDaysToYyyyMmDd(yyyyMmDd: string, daysToAdd: number): string {
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(yyyyMmDd)) return formatLocalYyyyMmDd(daysToAdd);
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + daysToAdd);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function diffDaysInclusive(startYyyyMmDd: string, endYyyyMmDd: string): number {
  if (
    !BLUEPRINT_LIMITS.DATE_PATTERN.test(startYyyyMmDd) ||
    !BLUEPRINT_LIMITS.DATE_PATTERN.test(endYyyyMmDd)
  ) {
    return 1;
  }
  const [sy, sm, sd] = startYyyyMmDd.split('-').map(Number);
  const [ey, em, ed] = endYyyyMmDd.split('-').map(Number);
  const sDt = new Date(sy, sm - 1, sd);
  const eDt = new Date(ey, em - 1, ed);
  const diff = Math.round((eDt.getTime() - sDt.getTime()) / (24 * 60 * 60 * 1000)) + 1;
  return Math.max(1, Math.min(BLUEPRINT_LIMITS.WORK_DAYS_MAX, diff));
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

export function formatDateRangeLabel(
  startDate: string,
  endDate?: string,
  numberOfDays?: number
): string {
  const days = numberOfDays && numberOfDays > 1 ? numberOfDays : 1;
  if (days <= 1 && (!endDate || endDate === startDate)) {
    return formatReadableDate(startDate);
  }
  const resolvedEnd =
    endDate && BLUEPRINT_LIMITS.DATE_PATTERN.test(endDate)
      ? endDate
      : addDaysToYyyyMmDd(startDate, days - 1);
  return `${formatReadableDate(startDate)} – ${formatReadableDate(resolvedEnd)}`;
}

export function formatWage(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function parseShiftTo24Hr(shiftHours: string): {
  startH: number;
  startM: number;
  endH: number;
  endM: number;
} {
  const m = (shiftHours || '')
    .toLowerCase()
    .match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|to|–)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
  if (!m) return { startH: 9, startM: 0, endH: 18, endM: 0 };
  let h1 = Number(m[1]);
  const m1 = Number(m[2] || 0);
  const ap1 = m[3];
  let h2 = Number(m[4]);
  const m2 = Number(m[5] || 0);
  const ap2 = m[6];
  if (ap1 === 'pm' && h1 < 12) h1 += 12;
  if (ap1 === 'am' && h1 === 12) h1 = 0;
  if (ap2 === 'pm' && h2 < 12) h2 += 12;
  if (ap2 === 'am' && h2 === 12) h2 = 0;
  return { startH: h1, startM: m1, endH: h2, endM: m2 };
}

export function buildGoogleCalendarUrl(params: {
  title: string;
  workDate: string;
  endDate?: string;
  numberOfDays?: number;
  shiftHours?: string;
  location?: string;
  details?: string;
}): string {
  const startClean = BLUEPRINT_LIMITS.DATE_PATTERN.test(params.workDate)
    ? params.workDate
    : formatLocalYyyyMmDd(0);
  const days = params.numberOfDays && params.numberOfDays > 1 ? params.numberOfDays : 1;
  const startCompact = startClean.replace(/-/g, '');

  let datesParam = '';
  if (days > 1) {
    const resolvedEnd =
      params.endDate && BLUEPRINT_LIMITS.DATE_PATTERN.test(params.endDate)
        ? params.endDate
        : addDaysToYyyyMmDd(startClean, days - 1);
    const exclusiveEnd = addDaysToYyyyMmDd(resolvedEnd, 1).replace(/-/g, '');
    datesParam = `${startCompact}/${exclusiveEnd}`;
  } else {
    const { startH, startM, endH, endM } = parseShiftTo24Hr(params.shiftHours || '');
    const endCompact =
      endH < startH ? addDaysToYyyyMmDd(startClean, 1).replace(/-/g, '') : startCompact;
    const pad = (n: number) => String(n).padStart(2, '0');
    datesParam = `${startCompact}T${pad(startH)}${pad(startM)}00/${endCompact}T${pad(endH)}${pad(endM)}00`;
  }

  const url = new URL('https://calendar.google.com/calendar/render');
  url.searchParams.set('action', 'TEMPLATE');
  url.searchParams.set('text', params.title || 'KaamSetu Work Shift');
  url.searchParams.set('dates', datesParam);
  if (params.location) url.searchParams.set('location', params.location);
  if (params.details) url.searchParams.set('details', params.details);
  return url.toString();
}

export function getTodayIstYyyyMmDd(): string {
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    if (BLUEPRINT_LIMITS.DATE_PATTERN.test(formatted)) {
      return formatted;
    }
  } catch {
    // Fallback below if Intl timeZone is unavailable
  }
  const istNow = new Date(Date.now() + 330 * 60 * 1000);
  const y = istNow.getUTCFullYear();
  const m = String(istNow.getUTCMonth() + 1).padStart(2, '0');
  const d = String(istNow.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function hasWorkDatePassed(
  workDate?: string,
  endDate?: string,
  numberOfDays?: number
): boolean {
  if (!workDate || !BLUEPRINT_LIMITS.DATE_PATTERN.test(workDate)) return false;
  const days = numberOfDays && numberOfDays > 1 ? numberOfDays : 1;
  const resolvedEnd =
    endDate && BLUEPRINT_LIMITS.DATE_PATTERN.test(endDate)
      ? endDate
      : days > 1
        ? addDaysToYyyyMmDd(workDate, days - 1)
        : workDate;
  return getTodayIstYyyyMmDd() > resolvedEnd;
}
