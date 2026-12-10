import {
  distanceBetween,
  geohashForLocation,
  geohashQueryBounds,
} from 'geofire-common';

export function encodeGeohash(lat: number, lng: number): string {
  return geohashForLocation([lat, lng], 9);
}

export function computeDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  return distanceBetween([lat1, lng1], [lat2, lng2]);
}

export function getGeohashBounds(
  lat: number,
  lng: number,
  radiusKm: number
): [string, string][] {
  return geohashQueryBounds([lat, lng], radiusKm * 1000);
}

export function formatDistanceKm(km: number): string {
  if (km < 1) {
    return `${Math.max(0.1, Number(km.toFixed(1)))}`;
  }
  return km < 10 ? km.toFixed(1) : Math.round(km).toString();
}
