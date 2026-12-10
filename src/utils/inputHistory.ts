export type CachedFieldKey =
  | 'job_title'
  | 'shop_name'
  | 'city'
  | 'area'
  | 'pincode'
  | 'address_query'
  | 'shift_hours'
  | 'contact_phone'
  | 'user_name'
  | 'skills'
  | 'search_query';

export interface LastShopTemplate {
  shopName: string;
  city: string;
  area: string;
  pincode?: string;
  lat: number | null;
  lng: number | null;
  locationLabel: string;
  contactPhone: string;
  shiftHours: string;
}

export interface CachedPlaceSuggestion {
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
  placeType: string;
}

const HISTORY_PREFIX = 'kaamsetu_field_hist_v1_';
const LAST_SHOP_KEY = 'kaamsetu_last_shop_template_v1';
const PLACE_CACHE_KEY = 'kaamsetu_recent_places_v1';
const MAX_ITEMS_PER_FIELD = 12;

export function getFieldHistory(field: CachedFieldKey): string[] {
  try {
    const raw = localStorage.getItem(`${HISTORY_PREFIX}${field}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
  } catch {
    return [];
  }
}

export function saveFieldHistory(field: CachedFieldKey, value: string): void {
  const clean = value.trim();
  if (clean.length < 2) return;
  try {
    const existing = getFieldHistory(field).filter(
      (item) => item.toLowerCase() !== clean.toLowerCase()
    );
    const next = [clean, ...existing].slice(0, MAX_ITEMS_PER_FIELD);
    localStorage.setItem(`${HISTORY_PREFIX}${field}`, JSON.stringify(next));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function getLastShopTemplate(): LastShopTemplate | null {
  try {
    const raw = localStorage.getItem(LAST_SHOP_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LastShopTemplate;
  } catch {
    return null;
  }
}

export function saveLastShopTemplate(template: LastShopTemplate): void {
  if (!template.shopName.trim() && !template.city.trim()) return;
  try {
    localStorage.setItem(LAST_SHOP_KEY, JSON.stringify(template));
  } catch {
    // Ignore
  }
}

export function getRecentPlaces(): CachedPlaceSuggestion[] {
  try {
    const raw = localStorage.getItem(PLACE_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CachedPlaceSuggestion[]) : [];
  } catch {
    return [];
  }
}

export function saveRecentPlace(place: CachedPlaceSuggestion): void {
  try {
    const existing = getRecentPlaces().filter(
      (p) => p.fullLabel.toLowerCase() !== place.fullLabel.toLowerCase()
    );
    const next = [place, ...existing].slice(0, 10);
    localStorage.setItem(PLACE_CACHE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
}
