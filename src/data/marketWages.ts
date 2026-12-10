import { JobCategory, WageType } from '../types';

export interface SubCategoryOption {
  id: string;
  label: string;
  rateMultiplier: number; // Relative to category daily base rate
}

export const SUBCATEGORIES_BY_CATEGORY: Record<JobCategory, SubCategoryOption[]> = {
  shop_helper: [
    { id: 'kirana_helper', label: 'Kirana / Grocery Counter Helper', rateMultiplier: 1.0 },
    { id: 'medical_store', label: 'Medical / Pharmacy Store Helper', rateMultiplier: 1.08 },
    { id: 'hardware_paint', label: 'Hardware & Paint Shop Helper', rateMultiplier: 1.12 },
    { id: 'garment_saree', label: 'Garment / Saree Folding Helper', rateMultiplier: 1.05 },
    { id: 'tea_snacks', label: 'Tea / Snacks Shop Helper', rateMultiplier: 0.95 },
  ],
  loading: [
    { id: 'tempo_unload', label: 'Tempo / Truck Unloading', rateMultiplier: 1.25 },
    { id: 'godown_stack', label: 'Godown Sack Stacking (Heavy)', rateMultiplier: 1.3 },
    { id: 'furniture_shift', label: 'Furniture / Home Shifting Helper', rateMultiplier: 1.35 },
    { id: 'mandi_crates', label: 'Mandi / Sabzi Crate Loader', rateMultiplier: 1.18 },
  ],
  delivery: [
    { id: 'local_walk_cycle', label: 'Local Market Foot / Cycle Delivery', rateMultiplier: 1.0 },
    { id: 'two_wheeler', label: 'Two-Wheeler Delivery Rider', rateMultiplier: 1.25 },
    { id: 'water_milk', label: 'Water Can / Milk Crate Delivery', rateMultiplier: 1.15 },
    { id: 'parcel_runner', label: 'Courier / Wholesale Parcel Runner', rateMultiplier: 1.12 },
  ],
  cleaning: [
    { id: 'shop_sweep', label: 'Shop Sweeping & Mopping', rateMultiplier: 0.95 },
    { id: 'kitchen_utensil', label: 'Hotel / Dhaba Utensils & Deep Clean', rateMultiplier: 1.05 },
    { id: 'warehouse_clean', label: 'Godown / Warehouse Dusting & Sweep', rateMultiplier: 1.08 },
    { id: 'event_cleanup', label: 'Post-Event / Tent Site Cleanup', rateMultiplier: 1.15 },
  ],
  festival_staff: [
    { id: 'sweet_gift_pack', label: 'Sweet Box / Gift Hamper Packing', rateMultiplier: 1.1 },
    { id: 'pandal_decor', label: 'Pandal / Lighting & Tent Decoration', rateMultiplier: 1.22 },
    { id: 'crowd_counter', label: 'Festival Rush Counter & Queue Helper', rateMultiplier: 1.12 },
    { id: 'catering_serve', label: 'Catering / Prasad Stall Serving', rateMultiplier: 1.18 },
  ],
  sales: [
    { id: 'showroom_floor', label: 'Showroom Floor Sales Helper', rateMultiplier: 1.15 },
    { id: 'billing_assist', label: 'Counter & Billing Assistant', rateMultiplier: 1.2 },
    { id: 'promo_leaflet', label: 'Flyer / Canopy Market Promotion', rateMultiplier: 1.05 },
  ],
  packaging: [
    { id: 'carton_seal', label: 'Carton Sealing & Tape Labelling', rateMultiplier: 1.0 },
    { id: 'grain_weigh', label: 'Kirana Packet Weighing & Sealing', rateMultiplier: 1.05 },
    { id: 'ecommerce_sort', label: 'Dispatch Sorting & Polybag Packing', rateMultiplier: 1.12 },
  ],
  kitchen: [
    { id: 'veg_prep', label: 'Vegetable Cutting & Kitchen Prep', rateMultiplier: 1.02 },
    { id: 'tea_fastfood', label: 'Tea / Chaat / Fast-Food Counter', rateMultiplier: 1.15 },
    { id: 'cook_assistant', label: 'Cook / Tandoor Assistant (Skilled)', rateMultiplier: 1.3 },
    { id: 'dishwash', label: 'Dishwashing & Table Clearing', rateMultiplier: 0.95 },
  ],
  security: [
    { id: 'day_gate', label: 'Daytime Shop / Market Gate Watchman', rateMultiplier: 1.0 },
    { id: 'night_guard', label: 'Night Shift Godown Chowkidar', rateMultiplier: 1.22 },
    { id: 'parking_guide', label: 'Parking & Customer Gate Coordinator', rateMultiplier: 1.08 },
  ],
  other: [
    { id: 'general_daily', label: 'General Daily Helper', rateMultiplier: 1.0 },
    { id: 'tailor_assist', label: 'Tailor / Stitching Workshop Helper', rateMultiplier: 1.15 },
    { id: 'mechanic_tech', label: 'Electrician / Plumber / Repair Helper', rateMultiplier: 1.28 },
  ],
};

export interface ShiftPreset {
  id: string;
  label: string;
  shiftHours: string;
  hoursCount: number;
  isNight: boolean;
}

export const SHIFT_PRESETS: ShiftPreset[] = [
  { id: 'morning_4', label: 'Morning Half-Day (4 hrs: 8 AM - 12 PM)', shiftHours: '8:00 AM - 12:00 PM', hoursCount: 4, isNight: false },
  { id: 'evening_4', label: 'Evening Rush (4 hrs: 5 PM - 9 PM)', shiftHours: '5:00 PM - 9:00 PM', hoursCount: 4, isNight: false },
  { id: 'standard_8', label: 'Standard 8-Hr Shift (9 AM - 5 PM)', shiftHours: '9:00 AM - 5:00 PM', hoursCount: 8, isNight: false },
  { id: 'market_9', label: 'Full Market Shift (9 hrs: 9 AM - 6 PM)', shiftHours: '9:00 AM - 6:00 PM', hoursCount: 9, isNight: false },
  { id: 'shop_10', label: 'Extended Shop Shift (10 hrs: 9 AM - 7 PM)', shiftHours: '9:00 AM - 7:00 PM', hoursCount: 10, isNight: false },
  { id: 'retail_12', label: 'Long Retail Shift (12 hrs: 9 AM - 9 PM)', shiftHours: '9:00 AM - 9:00 PM', hoursCount: 12, isNight: false },
  { id: 'night_10', label: 'Night Shift (10 hrs: 9 PM - 7 AM)', shiftHours: '9:00 PM - 7:00 AM', hoursCount: 10, isNight: true },
];

export const DAYS_DURATION_PRESETS = [1, 2, 3, 4, 5, 7, 15, 30];

export function parseShiftHoursInfo(shiftHoursRaw: string): { hoursCount: number; isNight: boolean } {
  const s = (shiftHoursRaw || '').trim();
  const lower = s.toLowerCase();
  const isNightHint = lower.includes('night') || lower.includes('pm - ') && lower.includes('am');

  // Direct "X hr" / "X hrs" / "X hours"
  const explicitHr = lower.match(/(\d+(?:\.\d+)?)\s*(?:hr|hrs|hour|hours)\b/);
  if (explicitHr) {
    const h = Math.max(1, Math.min(18, Number(explicitHr[1]) || 8));
    return { hoursCount: h, isNight: isNightHint };
  }

  // Time range: e.g., "9:00 AM - 7:00 PM" or "10 AM to 8 PM"
  const rangeMatch = lower.match(
    /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|to|–)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/
  );
  if (rangeMatch) {
    let h1 = Number(rangeMatch[1]);
    const m1 = Number(rangeMatch[2] || 0);
    const ap1 = rangeMatch[3];
    let h2 = Number(rangeMatch[4]);
    const m2 = Number(rangeMatch[5] || 0);
    const ap2 = rangeMatch[6];

    if (ap1 === 'pm' && h1 < 12) h1 += 12;
    if (ap1 === 'am' && h1 === 12) h1 = 0;
    if (ap2 === 'pm' && h2 < 12) h2 += 12;
    if (ap2 === 'am' && h2 === 12) h2 = 0;

    let startMins = h1 * 60 + m1;
    let endMins = h2 * 60 + m2;
    if (endMins <= startMins) {
      endMins += 24 * 60;
    }
    const diffHours = (endMins - startMins) / 60;
    if (diffHours >= 1 && diffHours <= 18) {
      return {
        hoursCount: Math.round(diffHours * 10) / 10,
        isNight: isNightHint || h1 >= 20 || h2 <= 7,
      };
    }
  }

  return { hoursCount: 9, isNight: isNightHint };
}

const METRO_CITIES = [
  'mumbai',
  'delhi',
  'new delhi',
  'noida',
  'gurgaon',
  'gurugram',
  'bengaluru',
  'bangalore',
  'chennai',
  'hyderabad',
  'kolkata',
  'pune',
  'thane',
  'navi mumbai',
];

const TIER2_CITIES = [
  'ahmedabad',
  'surat',
  'jaipur',
  'lucknow',
  'indore',
  'patna',
  'ranchi',
  'nagpur',
  'bhopal',
  'vadodara',
  'chandigarh',
  'ludhiana',
  'kochi',
  'coimbatore',
  'visakhapatnam',
  'kanpur',
];

export function getCityWageTierMultiplier(cityRaw: string): { tierLabel: string; multiplier: number } {
  const c = (cityRaw || '').toLowerCase();
  if (METRO_CITIES.some((m) => c.includes(m))) {
    return { tierLabel: 'Metro City', multiplier: 1.28 };
  }
  if (TIER2_CITIES.some((m) => c.includes(m))) {
    return { tierLabel: 'Tier-2 City Market', multiplier: 1.05 };
  }
  return { tierLabel: 'Local Town / Cantt', multiplier: 0.9 };
}

const BASE_8HR_DAILY_BY_CATEGORY: Record<JobCategory, number> = {
  shop_helper: 550,
  loading: 720,
  delivery: 620,
  cleaning: 520,
  festival_staff: 680,
  sales: 600,
  packaging: 560,
  kitchen: 620,
  security: 580,
  other: 550,
};

export interface MarketWageBenchmark {
  min: number;
  max: number;
  recommended: number;
  hoursCount: number;
  isNight: boolean;
  cityTierLabel: string;
  assessment: 'low' | 'fair' | 'above_average';
  perHourEquivalent: number;
  totalProjectBudget: number | null;
}

export function calculateMarketWageBenchmark(params: {
  category: JobCategory;
  subCategory?: string;
  wageType: WageType;
  wageAmount: number;
  city: string;
  shiftHours: string;
  numberOfDays?: number;
}): MarketWageBenchmark {
  const { hoursCount, isNight } = parseShiftHoursInfo(params.shiftHours);
  const { tierLabel, multiplier: cityMult } = getCityWageTierMultiplier(params.city);

  const subOpts = SUBCATEGORIES_BY_CATEGORY[params.category] || [];
  const matchedSub = subOpts.find(
    (s) => s.id === params.subCategory || s.label === params.subCategory
  );
  const subMult = matchedSub ? matchedSub.rateMultiplier : 1.0;

  // Time multiplier: 8h = 1.0x; overtime (>9h) pays ~1.12x per extra hour
  const regularHours = Math.min(hoursCount, 9);
  const extraHours = Math.max(0, hoursCount - 9);
  const hourFactor = Math.max(0.5, (regularHours + extraHours * 1.15) / 8);
  const nightMult = isNight ? 1.15 : 1.0;

  const categoryBase =
    BASE_8HR_DAILY_BY_CATEGORY[params.category] ?? BASE_8HR_DAILY_BY_CATEGORY.other;
  const baseDaily = categoryBase * cityMult * subMult * hourFactor * nightMult;

  let center = baseDaily;
  if (params.wageType === 'hourly') {
    center = (baseDaily / Math.max(4, hoursCount)) * 1.15;
  } else if (params.wageType === 'monthly') {
    center = baseDaily * 26;
  } else if (params.wageType === 'festival') {
    center = baseDaily * 1.25;
  }

  const roundStep = params.wageType === 'monthly' ? 500 : params.wageType === 'hourly' ? 10 : 50;
  const roundTo = (v: number) => Math.max(roundStep, Math.round(v / roundStep) * roundStep);

  const recommended = roundTo(center);
  const min = roundTo(center * 0.85);
  const max = Math.max(min + roundStep, roundTo(center * 1.2));

  let assessment: 'low' | 'fair' | 'above_average' = 'fair';
  if (params.wageAmount < min) {
    assessment = 'low';
  } else if (params.wageAmount > max) {
    assessment = 'above_average';
  }

  const perHourEquivalent =
    params.wageType === 'hourly'
      ? Math.round(params.wageAmount)
      : params.wageType === 'monthly'
        ? Math.round(params.wageAmount / (26 * Math.max(1, hoursCount)))
        : Math.round(params.wageAmount / Math.max(1, hoursCount));

  const days = params.numberOfDays && params.numberOfDays > 1 ? params.numberOfDays : 1;
  const totalProjectBudget =
    days > 1 && (params.wageType === 'daily' || params.wageType === 'festival')
      ? Math.round(params.wageAmount * days)
      : days > 1 && params.wageType === 'hourly'
        ? Math.round(params.wageAmount * hoursCount * days)
        : null;

  return {
    min,
    max,
    recommended,
    hoursCount,
    isNight,
    cityTierLabel: tierLabel,
    assessment,
    perHourEquivalent,
    totalProjectBudget,
  };
}
