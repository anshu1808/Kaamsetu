import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { TranslationDict } from '../i18n';
import { EmployerRatingSummary, JobApplication, JobPosting, LanguageCode } from '../types';
import { GatedJobAction, JobCard } from './JobCard';

export interface JobWithDistance extends JobPosting {
  distanceKm: number | null;
}

interface JobsMapViewProps {
  jobs: JobWithDistance[];
  workerCoords: { lat: number; lng: number } | null;
  radiusKm?: number;
  currentUid: string | null;
  language: LanguageCode;
  autoTranslate: boolean;
  myApplications: JobApplication[];
  savedJobIds?: Set<string>;
  employerRatings?: Record<string, EmployerRatingSummary>;
  t: TranslationDict;
  onApply: (job: JobPosting) => void;
  onChat: (job: JobPosting) => void;
  onAskSafety: (job: JobPosting) => void;
  onToggleSave?: (job: JobPosting) => void;
  onViewDetails?: (job: JobPosting) => void;
  onRequireAuth?: (reason: string, action: GatedJobAction, job: JobPosting) => void;
  onCloseRecruitment?: (job: JobPosting) => void;
  onArchive?: (job: JobPosting) => void;
  onReport?: (job: JobPosting) => void;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createJobPin(isSelected: boolean, labelText: string): L.DivIcon {
  const bg = isSelected ? '#0f172a' : '#0f766e';
  return L.divIcon({
    className: 'kaamsetu-job-pin',
    html: `<div style="display:inline-flex;align-items:center;justify-content:center;padding:4px 8px;border-radius:8px;background:${bg};color:#ffffff;font-size:11px;font-weight:700;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.35);white-space:nowrap;">${escapeHtml(labelText)}</div>`,
    iconSize: [72, 26],
    iconAnchor: [36, 13],
  });
}

function createWorkerPin(): L.DivIcon {
  return L.divIcon({
    className: 'kaamsetu-worker-pin',
    html: `<div style="width:18px;height:18px;border-radius:9999px;background:#2563eb;border:3px solid #ffffff;box-shadow:0 0 0 4px rgba(37,99,235,0.25);"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

export function JobsMapView({
  jobs,
  workerCoords,
  radiusKm,
  currentUid,
  language,
  autoTranslate,
  myApplications,
  savedJobIds,
  employerRatings = {},
  t,
  onApply,
  onChat,
  onAskSafety,
  onToggleSave,
  onViewDetails,
  onRequireAuth,
  onCloseRecruitment,
  onArchive,
  onReport,
}: JobsMapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(
    jobs.find((j) => typeof j.lat === 'number' && typeof j.lng === 'number')?.id || null
  );

  const mappableJobs = jobs.filter(
    (j) => typeof j.lat === 'number' && typeof j.lng === 'number'
  );

  const selectedJob =
    mappableJobs.find((j) => j.id === selectedJobId) || mappableJobs[0] || null;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialCenter: [number, number] = workerCoords
      ? [workerCoords.lat, workerCoords.lng]
      : mappableJobs[0]?.lat && mappableJobs[0]?.lng
        ? [mappableJobs[0].lat, mappableJobs[0].lng]
        : [20.5937, 78.9629];

    const map = L.map(el, {
      center: initialCenter,
      zoom: workerCoords || mappableJobs.length > 0 ? 12 : 5,
    });

    const tileUrl =
      import.meta.env.VITE_MAP_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    L.tileLayer(tileUrl, {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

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
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    map.invalidateSize();
    group.clearLayers();
    const boundsPoints: [number, number][] = [];

    if (workerCoords) {
      L.circle([workerCoords.lat, workerCoords.lng], {
        radius: radiusKm ? radiusKm * 1000 : 250,
        color: '#2563eb',
        weight: 1.5,
        dashArray: radiusKm ? '4 4' : undefined,
        fillColor: '#3b82f6',
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(group);
      L.marker([workerCoords.lat, workerCoords.lng], {
        icon: createWorkerPin(),
      })
        .addTo(group)
        .bindPopup(`<div style="font-size:12px;font-weight:700;">Your Location</div>`);
      boundsPoints.push([workerCoords.lat, workerCoords.lng]);
    }

    for (const job of mappableJobs) {
      if (typeof job.lat !== 'number' || typeof job.lng !== 'number') continue;
      const isSelected = selectedJob?.id === job.id;
      const popupHtml = `<div style="min-width:170px;font-family:sans-serif;">
        <div style="font-size:12px;font-weight:700;color:#0f172a;">${escapeHtml(job.title)}</div>
        <div style="font-size:11px;color:#334155;margin-top:2px;">${escapeHtml(job.shopName)}</div>
        <div style="font-size:12px;font-weight:700;color:#0f766e;margin-top:3px;">₹${job.wageAmount} · ${escapeHtml(
          t.wageTypes[job.wageType]
        )}</div>
        <div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(
          job.locationLabel || `${job.area}, ${job.city}`
        )}</div>
      </div>`;

      const marker = L.marker([job.lat, job.lng], {
        icon: createJobPin(isSelected, `₹${job.wageAmount}`),
      })
        .addTo(group)
        .bindPopup(popupHtml);

      marker.on('click', () => {
        setSelectedJobId(job.id);
      });
      boundsPoints.push([job.lat, job.lng]);
    }

    if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 13);
    } else if (boundsPoints.length > 1) {
      map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 14 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobs, workerCoords?.lat, workerCoords?.lng, radiusKm, selectedJob?.id]);

  return (
    <div className="space-y-5">
      <div
        ref={containerRef}
        className="w-full h-[360px] sm:h-[440px] rounded-2xl overflow-hidden border border-slate-200 z-0 relative bg-slate-100"
      />

      {selectedJob && (
        <div className="max-w-xl">
          <JobCard
            job={selectedJob}
            distanceKm={selectedJob.distanceKm}
            employerRating={employerRatings[selectedJob.employerId]}
            currentUid={currentUid}
            language={language}
            autoTranslate={autoTranslate}
            application={myApplications.find((a) => a.jobId === selectedJob.id)}
            isSaved={savedJobIds?.has(selectedJob.id)}
            t={t}
            onApply={onApply}
            onChat={onChat}
            onAskSafety={onAskSafety}
            onToggleSave={onToggleSave}
            onViewDetails={onViewDetails}
            onRequireAuth={onRequireAuth}
            onCloseRecruitment={onCloseRecruitment}
            onArchive={onArchive}
            onReport={onReport}
          />
        </div>
      )}
    </div>
  );
}
