import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { BLUEPRINT_LIMITS } from '../src/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface CompactPinRecord {
  s: string; // State
  d: string; // District
  la: number; // Approximate latitude centroid
  ln: number; // Approximate longitude centroid
  o: string[]; // Post office names
}

interface IndexedPinEntry {
  pin: string;
  state: string;
  stateNorm: string;
  district: string;
  districtNorm: string;
  lat: number;
  lng: number;
  offices: string[];
  officesNorm: string[];
}

export interface OfflinePincodeSuggestion {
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
  source: 'indiapost';
  isApproximate?: boolean;
}

function normalizeSearchText(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[,./\\()-]+/g, ' ')
    .replace(/\b(bazaar|bazar)\b/g, 'bazar')
    .replace(/\b(bagh|baag|bag)\b/g, 'bagh')
    .replace(/\b(cantonment|cantt)\b/g, 'cantt')
    .replace(/\b(chauk|chowk)\b/g, 'chowk')
    .replace(/\b(gunj|ganj)\b/g, 'ganj')
    .replace(/\b(h\.?o|s\.?o|b\.?o)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STATE_ALIASES: Record<string, string> = {
  'nct of delhi': 'delhi',
  'new delhi': 'delhi',
  'delhi': 'delhi',
  'orissa': 'odisha',
  'odisha': 'odisha',
  'uttaranchal': 'uttarakhand',
  'uttarakhand': 'uttarakhand',
  'pondicherry': 'puducherry',
  'puducherry': 'puducherry',
  'andaman and nicobar': 'andaman and nicobar islands',
  'andaman and nicobar islands': 'andaman and nicobar islands',
  'dadra and nagar haveli': 'dadra and nagar haveli and daman and diu',
  'daman and diu': 'dadra and nagar haveli and daman and diu',
  'dadra and nagar haveli and daman and diu': 'dadra and nagar haveli and daman and diu',
  'jammu and kashmir': 'jammu and kashmir',
  'chhatisgarh': 'chhattisgarh',
  'chhattisgarh': 'chhattisgarh',
  'tamilnadu': 'tamil nadu',
  'tamil nadu': 'tamil nadu',
  'westbengal': 'west bengal',
  'west bengal': 'west bengal',
};

const CITY_TO_STATE_HINTS: Record<string, string> = {
  mumbai: 'maharashtra',
  bombay: 'maharashtra',
  pune: 'maharashtra',
  nagpur: 'maharashtra',
  thane: 'maharashtra',
  nashik: 'maharashtra',
  aurangabad: 'maharashtra',
  'navi mumbai': 'maharashtra',
  delhi: 'delhi',
  'new delhi': 'delhi',
  bengaluru: 'karnataka',
  bangalore: 'karnataka',
  mysuru: 'karnataka',
  mysore: 'karnataka',
  mangaluru: 'karnataka',
  hubballi: 'karnataka',
  kolkata: 'west bengal',
  calcutta: 'west bengal',
  howrah: 'west bengal',
  siliguri: 'west bengal',
  durgapur: 'west bengal',
  chennai: 'tamil nadu',
  madras: 'tamil nadu',
  coimbatore: 'tamil nadu',
  madurai: 'tamil nadu',
  salem: 'tamil nadu',
  tiruchirappalli: 'tamil nadu',
  hyderabad: 'telangana',
  warangal: 'telangana',
  secunderabad: 'telangana',
  ahmedabad: 'gujarat',
  surat: 'gujarat',
  vadodara: 'gujarat',
  baroda: 'gujarat',
  rajkot: 'gujarat',
  gandhinagar: 'gujarat',
  jaipur: 'rajasthan',
  jodhpur: 'rajasthan',
  udaipur: 'rajasthan',
  kota: 'rajasthan',
  ajmer: 'rajasthan',
  lucknow: 'uttar pradesh',
  kanpur: 'uttar pradesh',
  varanasi: 'uttar pradesh',
  banaras: 'uttar pradesh',
  noida: 'uttar pradesh',
  ghaziabad: 'uttar pradesh',
  agra: 'uttar pradesh',
  prayagraj: 'uttar pradesh',
  allahabad: 'uttar pradesh',
  meerut: 'uttar pradesh',
  patna: 'bihar',
  gaya: 'bihar',
  muzaffarpur: 'bihar',
  bhagalpur: 'bihar',
  ramgarh: 'jharkhand',
  'ramgarh cantt': 'jharkhand',
  ranchi: 'jharkhand',
  jamshedpur: 'jharkhand',
  dhanbad: 'jharkhand',
  bokaro: 'jharkhand',
  hazaribagh: 'jharkhand',
  indore: 'madhya pradesh',
  bhopal: 'madhya pradesh',
  gwalior: 'madhya pradesh',
  jabalpur: 'madhya pradesh',
  chandigarh: 'chandigarh',
  ludhiana: 'punjab',
  amritsar: 'punjab',
  jalandhar: 'punjab',
  patiala: 'punjab',
  gurugram: 'haryana',
  gurgaon: 'haryana',
  faridabad: 'haryana',
  panipat: 'haryana',
  rohtak: 'haryana',
  bhubaneswar: 'odisha',
  cuttack: 'odisha',
  puri: 'odisha',
  guwahati: 'assam',
  kochi: 'kerala',
  cochin: 'kerala',
  thiruvananthapuram: 'kerala',
  kozhikode: 'kerala',
  visakhapatnam: 'andhra pradesh',
  vizag: 'andhra pradesh',
  vijayawada: 'andhra pradesh',
  tirupati: 'andhra pradesh',
  raipur: 'chhattisgarh',
  dehradun: 'uttarakhand',
  haridwar: 'uttarakhand',
  shimla: 'himachal pradesh',
  srinagar: 'jammu and kashmir',
  jammu: 'jammu and kashmir',
  panaji: 'goa',
  margao: 'goa',
  imphal: 'manipur',
  shillong: 'meghalaya',
  agartala: 'tripura',
};

export function normalizeIndiaState(rawState: string): string {
  const norm = normalizeSearchText(rawState);
  if (!norm) return '';
  return STATE_ALIASES[norm] || norm;
}

export function isSameIndiaState(candidateState: string, hintState: string): boolean {
  const cleanHint = normalizeIndiaState(hintState);
  if (!cleanHint) return true;
  const cleanCandidate = normalizeIndiaState(candidateState);
  if (!cleanCandidate) return false;
  return (
    cleanCandidate === cleanHint ||
    cleanCandidate.includes(cleanHint) ||
    cleanHint.includes(cleanCandidate)
  );
}

function clampStr(val: string, maxLen: number): string {
  const t = val.trim();
  return t.length > maxLen ? t.slice(0, maxLen).trim() : t;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

let cachedIndex: IndexedPinEntry[] | null = null;
let cachedPinMap: Map<string, IndexedPinEntry> | null = null;
let cachedStateNames: Set<string> | null = null;
let cachedDistrictToUniqueState: Map<string, string> | null = null;

function ensureDirectoryLoaded(): {
  entries: IndexedPinEntry[];
  pinMap: Map<string, IndexedPinEntry>;
  stateNames: Set<string>;
  districtToUniqueState: Map<string, string>;
} {
  if (cachedIndex && cachedPinMap && cachedStateNames && cachedDistrictToUniqueState) {
    return {
      entries: cachedIndex,
      pinMap: cachedPinMap,
      stateNames: cachedStateNames,
      districtToUniqueState: cachedDistrictToUniqueState,
    };
  }

  const gzPath = path.resolve(__dirname, 'data', 'indiaPincodes.json.gz');
  const rawBuf = fs.readFileSync(gzPath);
  const jsonText = zlib.gunzipSync(rawBuf).toString('utf8');
  const parsed = JSON.parse(jsonText) as Record<string, CompactPinRecord>;

  const entries: IndexedPinEntry[] = [];
  const pinMap = new Map<string, IndexedPinEntry>();
  const stateNames = new Set<string>(Object.values(STATE_ALIASES));
  const districtStates = new Map<string, Set<string>>();

  for (const [pin, rec] of Object.entries(parsed)) {
    if (!BLUEPRINT_LIMITS.PINCODE_PATTERN.test(pin)) continue;
    const state = rec.s || 'India';
    const district = rec.d || state;
    const offices = Array.isArray(rec.o) ? rec.o : [];
    const entry: IndexedPinEntry = {
      pin,
      state,
      stateNorm: normalizeIndiaState(state),
      district,
      districtNorm: normalizeSearchText(district),
      lat: rec.la,
      lng: rec.ln,
      offices,
      officesNorm: offices.map((o) => normalizeSearchText(o)),
    };
    entries.push(entry);
    pinMap.set(pin, entry);
    if (entry.stateNorm && entry.stateNorm !== 'india') {
      stateNames.add(entry.stateNorm);
      if (entry.districtNorm) {
        const sSet = districtStates.get(entry.districtNorm) || new Set<string>();
        sSet.add(entry.stateNorm);
        districtStates.set(entry.districtNorm, sSet);
      }
    }
  }

  const districtToUniqueState = new Map<string, string>();
  for (const [dist, sSet] of districtStates.entries()) {
    if (sSet.size === 1) {
      const onlyState = Array.from(sSet)[0];
      if (onlyState) districtToUniqueState.set(dist, onlyState);
    }
  }

  cachedIndex = entries;
  cachedPinMap = pinMap;
  cachedStateNames = stateNames;
  cachedDistrictToUniqueState = districtToUniqueState;
  return { entries, pinMap, stateNames, districtToUniqueState };
}

export function resolveHintState(cityHint = '', stateHint = ''): string {
  const { stateNames, districtToUniqueState } = ensureDirectoryLoaded();

  const cleanStateHint = normalizeIndiaState(stateHint);
  if (cleanStateHint) {
    if (stateNames.has(cleanStateHint)) return cleanStateHint;
    if (CITY_TO_STATE_HINTS[cleanStateHint]) return CITY_TO_STATE_HINTS[cleanStateHint];
    return cleanStateHint;
  }

  const cleanCity = normalizeSearchText(cityHint);
  if (!cleanCity) return '';
  if (CITY_TO_STATE_HINTS[cleanCity]) return CITY_TO_STATE_HINTS[cleanCity];
  if (stateNames.has(cleanCity)) return cleanCity;
  if (districtToUniqueState.has(cleanCity)) return districtToUniqueState.get(cleanCity) || '';

  // Also check comma-separated / multi-word cityHint parts (e.g. "Vastrapur, Ahmedabad" or "Jaipur, Rajasthan")
  for (const part of cityHint.split(/[,|-]/)) {
    const normPart = normalizeSearchText(part);
    if (!normPart) continue;
    const stateCandidate = normalizeIndiaState(part);
    if (stateNames.has(stateCandidate)) return stateCandidate;
    if (CITY_TO_STATE_HINTS[normPart]) return CITY_TO_STATE_HINTS[normPart];
    if (districtToUniqueState.has(normPart)) return districtToUniqueState.get(normPart) || '';
  }

  return '';
}

function buildSuggestion(
  entry: IndexedPinEntry,
  officeName: string,
  idx: number
): OfflinePincodeSuggestion {
  const cleanArea = clampStr(officeName || entry.district, BLUEPRINT_LIMITS.AREA_MAX);
  const cleanCity = clampStr(entry.district, BLUEPRINT_LIMITS.CITY_MAX);
  const cleanState = clampStr(entry.state, 50);
  const primaryName = clampStr(
    cleanArea.toLowerCase() === cleanCity.toLowerCase()
      ? `${cleanArea} (${entry.pin})`
      : `${cleanArea}, ${cleanCity}`,
    80
  );
  const secondaryLabel = `${cleanState} · PIN ${entry.pin}`;
  const fullLabel = clampStr(
    `${cleanArea}, ${cleanCity}, ${cleanState} ${entry.pin}`,
    BLUEPRINT_LIMITS.LOCATION_LABEL_MAX
  );

  return {
    id: `offline_pin_${entry.pin}_${idx}`,
    primaryName,
    secondaryLabel,
    fullLabel,
    city: cleanCity,
    area: cleanArea,
    state: cleanState,
    pincode: entry.pin,
    lat: entry.lat,
    lng: entry.lng,
    source: 'indiapost',
    isApproximate: true,
  };
}

export function lookupOfflinePincode(pincode: string, limit = 12): OfflinePincodeSuggestion[] {
  const cleanPin = pincode.replace(/\D/g, '').slice(0, 6);
  if (!BLUEPRINT_LIMITS.PINCODE_PATTERN.test(cleanPin)) return [];
  const { pinMap } = ensureDirectoryLoaded();
  const entry = pinMap.get(cleanPin);
  if (!entry) return [];

  const capped = Math.max(1, Math.min(20, limit));
  const list = entry.offices.length > 0 ? entry.offices : [entry.district];
  return list.slice(0, capped).map((office, idx) => buildSuggestion(entry, office, idx));
}

export function searchOfflinePincodeDirectory(
  rawQuery: string,
  cityHint = '',
  pincodeHint = '',
  limit = 10,
  stateHint = ''
): OfflinePincodeSuggestion[] {
  const q = rawQuery.trim();
  if (q.length < 2) return [];
  const capped = Math.max(1, Math.min(12, limit));
  const resolvedHintState = resolveHintState(cityHint, stateHint);

  // If query is purely digits (3-6 chars), prioritize PIN prefix / exact PIN match
  const digitsOnly = q.replace(/\s+/g, '');
  if (/^\d{3,6}$/.test(digitsOnly)) {
    if (digitsOnly.length === 6) {
      const exactPinResults = lookupOfflinePincode(digitsOnly, capped);
      if (stateHint.trim() && resolvedHintState) {
        return exactPinResults.filter((r) => isSameIndiaState(r.state, resolvedHintState));
      }
      return exactPinResults;
    }
    const { entries } = ensureDirectoryLoaded();
    const cleanPinHint = pincodeHint.replace(/\D/g, '');
    const normCityHint = normalizeSearchText(cityHint);
    const matches: Array<{ score: number; item: OfflinePincodeSuggestion }> = [];
    for (const entry of entries) {
      if (resolvedHintState && !isSameIndiaState(entry.stateNorm, resolvedHintState)) {
        continue;
      }
      if (entry.pin.startsWith(digitsOnly)) {
        const cityMatch =
          normCityHint &&
          (entry.districtNorm.includes(normCityHint) || normCityHint.includes(entry.districtNorm))
            ? 20
            : 0;
        const pinPrefixMatch =
          cleanPinHint && entry.pin.startsWith(cleanPinHint.slice(0, 3)) ? 10 : 0;
        matches.push({
          score: cityMatch + pinPrefixMatch,
          item: buildSuggestion(entry, entry.offices[0] || entry.district, 0),
        });
      }
    }
    matches.sort((a, b) => b.score - a.score);
    return matches.slice(0, capped).map((m) => m.item);
  }

  // Support combined locality + 6-digit PIN queries such as "Vastrapur 380015"
  const embeddedPinMatch = q.match(/\b([1-9][0-9]{5})\b/);
  const embeddedPin = embeddedPinMatch ? embeddedPinMatch[1] : '';
  const textWithoutPin = embeddedPin ? q.replace(/\b[1-9][0-9]{5}\b/g, ' ').trim() : q;

  const normQuery = normalizeSearchText(textWithoutPin);
  const tokens = normQuery.split(' ').filter((t) => t.length >= 2);
  if (tokens.length === 0) {
    if (!embeddedPin) return [];
    const pinHits = lookupOfflinePincode(embeddedPin, capped);
    return resolvedHintState
      ? pinHits.filter((r) => isSameIndiaState(r.state, resolvedHintState))
      : pinHits;
  }

  const normCityHint = normalizeSearchText(cityHint);
  const cleanPinHint = pincodeHint.replace(/\D/g, '');
  const { entries } = ensureDirectoryLoaded();

  const ranked: Array<{ score: number; item: OfflinePincodeSuggestion }> = [];

  for (const entry of entries) {
    // Strictly never return results from a different state when a city/state hint resolves to an Indian state
    if (resolvedHintState && !isSameIndiaState(entry.stateNorm, resolvedHintState)) {
      continue;
    }

    // When user specifies an embedded 6-digit PIN alongside locality words (e.g. "Vastrapur 380015"),
    // prioritize that exact PIN first while also allowing city/office matches if PIN is typoed.
    const embeddedPinBoost = embeddedPin
      ? entry.pin === embeddedPin
        ? 45
        : entry.pin.slice(0, 3) === embeddedPin.slice(0, 3)
          ? 6
          : 0
      : 0;

    const cityBoost =
      normCityHint &&
      (entry.districtNorm.includes(normCityHint) ||
        normCityHint.includes(entry.districtNorm) ||
        entry.stateNorm.includes(normCityHint))
        ? 16
        : 0;
    const pinBoost =
      cleanPinHint && entry.pin === cleanPinHint
        ? 22
        : cleanPinHint && cleanPinHint.length >= 3 && entry.pin.startsWith(cleanPinHint.slice(0, 3))
          ? 8
          : 0;

    let districtHits = 0;
    for (const tok of tokens) {
      if (entry.districtNorm.includes(tok) || entry.stateNorm.includes(tok)) {
        districtHits += 1;
      }
    }

    let bestOfficeIdx = -1;
    let bestOfficeScore = 0;

    for (let i = 0; i < entry.officesNorm.length; i += 1) {
      const offNorm = entry.officesNorm[i];
      let matched = 0;
      let prefixMatches = 0;

      for (const tok of tokens) {
        if (offNorm.includes(tok)) {
          matched += 1.4;
          if (offNorm.startsWith(tok) || offNorm.includes(` ${tok}`)) {
            prefixMatches += 1;
          }
        } else if (entry.districtNorm.includes(tok) || entry.stateNorm.includes(tok)) {
          matched += 0.9;
        }
      }

      if (matched < tokens.length) continue;

      let score =
        matched * 10 + prefixMatches * 4 + embeddedPinBoost + cityBoost + pinBoost;
      if (offNorm === normQuery) score += 28;
      else if (offNorm.startsWith(normQuery)) score += 14;

      const rawOffice = entry.offices[i] || '';
      if (rawOffice.includes('H.O') || rawOffice.includes('G.P.O')) {
        score += 2;
      }

      if (score > bestOfficeScore) {
        bestOfficeScore = score;
        bestOfficeIdx = i;
      }
    }

    if (bestOfficeIdx >= 0) {
      ranked.push({
        score: bestOfficeScore,
        item: buildSuggestion(entry, entry.offices[bestOfficeIdx], bestOfficeIdx),
      });
    } else if (
      tokens.length === 1 &&
      districtHits === 1 &&
      entry.districtNorm.startsWith(tokens[0])
    ) {
      const baseScore =
        (entry.districtNorm === tokens[0] ? 24 : 15) + embeddedPinBoost + cityBoost + pinBoost;
      ranked.push({
        score: baseScore,
        item: buildSuggestion(entry, entry.offices[0] || entry.district, 0),
      });
    } else if (embeddedPin && entry.pin === embeddedPin) {
      // Fallback: if PIN matched exactly even when text token didn't match post-office name directly
      ranked.push({
        score: 20 + cityBoost,
        item: buildSuggestion(entry, entry.offices[0] || entry.district, 0),
      });
    }
  }

  ranked.sort((a, b) => b.score - a.score);
  return ranked.slice(0, capped).map((r) => r.item);
}

export function findNearestOfflinePincode(
  lat: number,
  lng: number,
  maxKm = 25
): {
  label: string;
  city: string;
  area: string;
  state: string;
  pincode: string;
  distanceKm: number;
} | null {
  const { entries } = ensureDirectoryLoaded();
  let bestEntry: IndexedPinEntry | null = null;
  let bestDistSq = Infinity;

  // Quick degree filter (~1 degree ~ 111km)
  const cosLat = Math.cos((lat * Math.PI) / 180);
  for (const entry of entries) {
    const dLat = entry.lat - lat;
    if (Math.abs(dLat) > 0.5) continue;
    const dLng = (entry.lng - lng) * cosLat;
    if (Math.abs(dLng) > 0.5) continue;
    const dSq = dLat * dLat + dLng * dLng;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestEntry = entry;
    }
  }

  if (!bestEntry) return null;
  const distKm = haversineKm(lat, lng, bestEntry.lat, bestEntry.lng);
  if (distKm > maxKm) return null;

  const area = clampStr(bestEntry.offices[0] || bestEntry.district, BLUEPRINT_LIMITS.AREA_MAX);
  const city = clampStr(bestEntry.district, BLUEPRINT_LIMITS.CITY_MAX);
  const state = clampStr(bestEntry.state, 50);
  const label = clampStr(
    `${area}, ${city}, ${state} ${bestEntry.pin}`,
    BLUEPRINT_LIMITS.LOCATION_LABEL_MAX
  );

  return {
    label,
    city,
    area,
    state,
    pincode: bestEntry.pin,
    distanceKm: distKm,
  };
}

export function getIndiaPincodeDirectoryStats(): { totalPincodes: number } {
  const { entries } = ensureDirectoryLoaded();
  return { totalPincodes: entries.length };
}
