import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { AlertTriangle, Layers, LocateFixed } from 'lucide-react';

interface LocationPickerMapProps {
  lat: number | null;
  lng: number | null;
  locationLabel?: string;
  pincode?: string;
  userGpsCoords?: { lat: number; lng: number } | null;
  allowedRadiusKm?: number;
  recenterLabel?: string;
  streetLabel?: string;
  satelliteLabel?: string;
  isApproximate?: boolean;
  approximateBadgeLabel?: string;
  onChange: (lat: number, lng: number) => void;
  onRecenterGps?: () => void;
}

const DEFAULT_CENTER: [number, number] = [20.5937, 78.9629]; // India center fallback
const MAP_TILE_URL =
  import.meta.env.VITE_MAP_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const ESRI_SATELLITE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_ATTRIBUTION =
  'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createPinIcon(isApproximate = false): L.DivIcon {
  const color = isApproximate ? '#d97706' : '#0f766e';
  const halo = isApproximate ? '0 0 0 6px rgba(217,119,6,0.28), ' : '';
  return L.divIcon({
    className: 'kaamsetu-pin',
    html: `<div style="position:relative;width:30px;height:30px;display:flex;align-items:center;justify-content:center;">
      <div style="width:26px;height:26px;border-radius:9999px;background:${color};border:3px solid #ffffff;box-shadow:${halo}0 3px 10px rgba(15,23,42,0.4);"></div>
    </div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

function createUserGpsIcon(): L.DivIcon {
  return L.divIcon({
    className: 'kaamsetu-gps-dot',
    html: `<div style="width:16px;height:16px;border-radius:9999px;background:#2563eb;border:3px solid #ffffff;box-shadow:0 0 0 5px rgba(37,99,235,0.28);"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

export function LocationPickerMap({
  lat,
  lng,
  locationLabel,
  pincode,
  userGpsCoords,
  allowedRadiusKm = 30,
  recenterLabel = 'Center on GPS',
  streetLabel = 'Map',
  satelliteLabel = 'Satellite',
  isApproximate = false,
  approximateBadgeLabel = 'Approximate - please confirm on the map',
  onChange,
  onRecenterGps,
}: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const gpsMarkerRef = useRef<L.Marker | null>(null);
  const gpsCircleRef = useRef<L.Circle | null>(null);
  const lastCenteredCoordRef = useRef<string | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [mapLayer, setMapLayer] = useState<'street' | 'satellite'>('street');

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialCenter: [number, number] =
      lat !== null && lng !== null
        ? [lat, lng]
        : userGpsCoords
          ? [userGpsCoords.lat, userGpsCoords.lng]
          : DEFAULT_CENTER;
    const initialZoom = lat !== null && lng !== null ? 15 : userGpsCoords ? 14 : 5;

    const map = L.map(el, {
      center: initialCenter,
      zoom: initialZoom,
      zoomControl: true,
    });

    tileLayerRef.current = L.tileLayer(MAP_TILE_URL, {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      onChangeRef.current(
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6))
      );
    });

    mapRef.current = map;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 160);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        map.invalidateSize();
      });
      observer.observe(el);
    }

    return () => {
      window.clearTimeout(resizeTimer);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markerRef.current = null;
      gpsMarkerRef.current = null;
      gpsCircleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
      tileLayerRef.current = null;
    }

    const layer =
      mapLayer === 'satellite'
        ? L.tileLayer(ESRI_SATELLITE_URL, {
            attribution: ESRI_ATTRIBUTION,
            maxZoom: 19,
          })
        : L.tileLayer(MAP_TILE_URL, {
            attribution: '&copy; OpenStreetMap contributors',
            maxZoom: 19,
          });

    layer.addTo(map);
    layer.bringToBack();
    tileLayerRef.current = layer;
  }, [mapLayer]);

  // Sync draggable work location marker + popup (fly only when coordinates actually change)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (lat === null || lng === null) {
      lastCenteredCoordRef.current = null;
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    const pos: [number, number] = [lat, lng];
    const coordKey = `${lat.toFixed(5)}_${lng.toFixed(5)}`;
    const popupHtml = `<div style="min-width:160px;font-family:sans-serif;">
      <div style="font-weight:700;font-size:12px;color:#0f172a;margin-bottom:2px;">${escapeHtml(
        locationLabel || 'Selected Work Location'
      )}</div>
      ${
        pincode
          ? `<div style="font-size:11px;color:#0f766e;font-weight:600;">PIN ${escapeHtml(pincode)}</div>`
          : ''
      }
      <div style="font-size:10px;color:#64748b;margin-top:2px;">${lat.toFixed(5)}, ${lng.toFixed(5)}</div>
    </div>`;

    if (!markerRef.current) {
      const marker = L.marker(pos, {
        draggable: true,
        icon: createPinIcon(isApproximate),
      })
        .addTo(map)
        .bindPopup(popupHtml);

      marker.on('dragend', () => {
        const next = marker.getLatLng();
        onChangeRef.current(
          Number(next.lat.toFixed(6)),
          Number(next.lng.toFixed(6))
        );
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng(pos);
      markerRef.current.setIcon(createPinIcon(isApproximate));
      markerRef.current.setPopupContent(popupHtml);
    }

    if (lastCenteredCoordRef.current !== coordKey) {
      lastCenteredCoordRef.current = coordKey;
      map.invalidateSize();
      const targetZoom = Math.max(map.getZoom(), 15);
      map.setView(pos, targetZoom, { animate: true });
    }
  }, [lat, lng, locationLabel, pincode, isApproximate]);

  // Sync blue live GPS dot & accuracy circle when available
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!userGpsCoords) {
      if (gpsMarkerRef.current) {
        gpsMarkerRef.current.remove();
        gpsMarkerRef.current = null;
      }
      if (gpsCircleRef.current) {
        gpsCircleRef.current.remove();
        gpsCircleRef.current = null;
      }
      return;
    }

    const gpsPos: [number, number] = [userGpsCoords.lat, userGpsCoords.lng];
    if (!gpsMarkerRef.current) {
      gpsMarkerRef.current = L.marker(gpsPos, {
        icon: createUserGpsIcon(),
        interactive: false,
      }).addTo(map);
    } else {
      gpsMarkerRef.current.setLatLng(gpsPos);
    }

    const circleRadiusMeters = Math.max(500, Math.min(50000, allowedRadiusKm * 1000));
    if (!gpsCircleRef.current) {
      gpsCircleRef.current = L.circle(gpsPos, {
        radius: circleRadiusMeters,
        color: '#2563eb',
        weight: 1.5,
        dashArray: '5 5',
        fillColor: '#3b82f6',
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(map);
    } else {
      gpsCircleRef.current.setLatLng(gpsPos);
      gpsCircleRef.current.setRadius(circleRadiusMeters);
    }

    if (lat === null || lng === null) {
      map.setView(gpsPos, 13, { animate: true });
    }
  }, [userGpsCoords, allowedRadiusKm, lat, lng]);

  return (
    <div
      className={`relative w-full h-64 sm:h-72 rounded-xl overflow-hidden border z-0 bg-slate-100 ${
        isApproximate && lat !== null && lng !== null
          ? 'border-amber-400 ring-2 ring-amber-200'
          : 'border-slate-300'
      }`}
    >
      <div ref={containerRef} className="w-full h-full" />
      {isApproximate && lat !== null && lng !== null && (
        <div className="pointer-events-none absolute top-3 left-3 right-36 z-[400]">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50/95 border border-amber-300 text-amber-950 text-[11px] font-bold shadow-sm">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="truncate">{approximateBadgeLabel}</span>
          </div>
        </div>
      )}
      <div className="absolute top-3 right-3 z-[400] flex items-center gap-1.5">
        <button
          type="button"
          onClick={() =>
            setMapLayer((prev) => (prev === 'street' ? 'satellite' : 'street'))
          }
          aria-pressed={mapLayer === 'satellite'}
          aria-label={mapLayer === 'satellite' ? streetLabel : satelliteLabel}
          title={mapLayer === 'satellite' ? streetLabel : satelliteLabel}
          className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-800 bg-white/95 hover:bg-white border border-slate-300 rounded-lg shadow-md transition-colors whitespace-nowrap"
        >
          <Layers className="w-3.5 h-3.5 text-teal-700 shrink-0" />
          <span>{mapLayer === 'satellite' ? streetLabel : satelliteLabel}</span>
        </button>
        {onRecenterGps && (
          <button
            type="button"
            onClick={onRecenterGps}
            title={recenterLabel}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white/95 hover:bg-white border border-slate-300 rounded-lg shadow-md transition-colors whitespace-nowrap"
          >
            <LocateFixed className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>{recenterLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
}
