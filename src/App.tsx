import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  endAt,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAt,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Bookmark,
  Briefcase,
  CheckCircle2,
  Database,
  Globe,
  List,
  Loader2,
  LocateFixed,
  LogOut,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  Phone,
  PlusCircle,
  Search,
  ShieldCheck,
  UserCircle2,
  ClipboardList,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signOut,
} from './firebase';
import { LANGUAGES, TRANSLATIONS } from './i18n';
import {
  BLUEPRINT_LIMITS,
  ChatThread,
  JobApplication,
  JobCategory,
  JobPosting,
  LanguageCode,
  ScheduleType,
  UserPrivateInfo,
  UserPublicProfile,
  UserRole,
  WageType,
} from './types';
import { AuthModal } from './components/AuthModal';
import { OnboardingModal } from './components/OnboardingModal';
import { GatedJobAction, JobCard } from './components/JobCard';
import { JobDetailsModal } from './components/JobDetailsModal';
import { JobsMapView, JobWithDistance } from './components/JobsMapView';
import {
  clearPendingJobDraftFlag,
  hasPendingJobDraftPublish,
  PostJobForm,
} from './components/PostJobForm';
import { ApplyModal } from './components/ApplyModal';
import { ActivityView } from './components/ActivityView';
import { ChatView } from './components/ChatView';
import { HelperChatDrawer } from './components/HelperChatDrawer';
import { INDIA_CITY_DIRECTORY, KNOWN_INDIA_PLACES } from './data/indiaLocations';
import { buildSampleTestJobs } from './data/sampleJobs';
import {
  autocompletePlacesClient,
  geocodeAddressClient,
  PlaceSuggestion,
  reverseGeocodeClient,
} from './services/aiClient';
import { sanitizeText } from './utils/dates';
import { computeDistanceKm, getGeohashBounds } from './utils/geo';
import {
  getRecentPlaces,
  saveFieldHistory,
  saveRecentPlace,
} from './utils/inputHistory';
import { AutocompleteInput } from './components/AutocompleteInput';

type ActiveTab = 'board' | 'post' | 'activity' | 'messages';

type PendingGuestAction =
  | { type: 'apply'; job: JobPosting }
  | { type: 'chat'; job: JobPosting }
  | { type: 'call'; job: JobPosting }
  | { type: 'save'; job: JobPosting }
  | { type: 'post' }
  | { type: 'activity' }
  | { type: 'messages' };

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export default function App() {
  const [language, setLanguage] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem('kaamsetu_lang') as LanguageCode | null;
    return saved && TRANSLATIONS[saved] ? saved : 'en';
  });
  const t = TRANSLATIONS[language];

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserPublicProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | null>(null);
  const [authDefaultMethod, setAuthDefaultMethod] = useState<'google' | 'phone' | 'email'>('google');
  const [authPrefillPhone, setAuthPrefillPhone] = useState<string>('');
  const [pendingRole, setPendingRole] = useState<UserRole>('worker');
  const [pendingAction, setPendingAction] = useState<PendingGuestAction | null>(null);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [loginKind, setLoginKind] = useState<'first_time' | 'returning' | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('board');
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [applyTargetJob, setApplyTargetJob] = useState<JobPosting | null>(null);
  const [detailsJob, setDetailsJob] = useState<JobPosting | null>(null);
  const [autoRevealDetailsPhone, setAutoRevealDetailsPhone] = useState(false);

  // Live Firestore collections
  const [openJobs, setOpenJobs] = useState<JobPosting[]>([]);
  const [myJobs, setMyJobs] = useState<JobPosting[]>([]);
  const [myApplications, setMyApplications] = useState<JobApplication[]>([]);
  const [incomingApplications, setIncomingApplications] = useState<JobApplication[]>([]);
  const [workerChats, setWorkerChats] = useState<ChatThread[]>([]);
  const [employerChats, setEmployerChats] = useState<ChatThread[]>([]);
  const [savedJobIds, setSavedJobIds] = useState<Set<string>>(new Set());

  // Job board filters & AI helpers
  const [searchQuery, setSearchQuery] = useState('');
  const [scheduleFilter, setScheduleFilter] = useState<'all' | ScheduleType>('all');
  const [selectedWageTypes, setSelectedWageTypes] = useState<WageType[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<'all' | JobCategory>('all');
  const [savedOnlyFilter, setSavedOnlyFilter] = useState(false);
  const [useSamplePreview, setUseSamplePreview] = useState(false);
  const sampleJobs = useMemo(() => buildSampleTestJobs(), []);
  const [autoTranslate, setAutoTranslate] = useState(false);
  const [helperOpen, setHelperOpen] = useState(false);
  const [helperJobContext, setHelperJobContext] = useState<JobPosting | null>(null);

  // Nearby work & live location (worker coordinates stay strictly in browser memory)
  const [nearbyActive, setNearbyActive] = useState(false);
  const [radiusKm, setRadiusKm] = useState<number>(15);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [workerCoords, setWorkerCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [queryCenter, setQueryCenter] = useState<{ lat: number; lng: number } | null>(null);
  const queryCenterRef = useRef<{ lat: number; lng: number } | null>(null);
  const [manualAreaLabel, setManualAreaLabel] = useState<string | null>(null);
  const [gpsWatching, setGpsWatching] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<
    'idle' | 'locating' | 'active' | 'denied' | 'unavailable'
  >('idle');
  const [showManualArea, setShowManualArea] = useState(false);
  const [manualAreaInput, setManualAreaInput] = useState('');
  const [manualAreaSuggestions, setManualAreaSuggestions] = useState<PlaceSuggestion[]>([]);
  const [manualSuggestionsOpen, setManualSuggestionsOpen] = useState(false);
  const [manualAreaLoading, setManualAreaLoading] = useState(false);
  const [manualAreaError, setManualAreaError] = useState<string | null>(null);
  const [nearbyJobs, setNearbyJobs] = useState<JobPosting[]>([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [indexWarningUrl, setIndexWarningUrl] = useState<string | null>(null);
  const manualAreaBoxRef = useRef<HTMLDivElement | null>(null);

  const handleLanguageChange = (lang: LanguageCode) => {
    setLanguage(lang);
    localStorage.setItem('kaamsetu_lang', lang);
  };

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setProfile(null);
        setPrivateInfo(null);
        setLoginKind(null);
        setOnboardingOpen(false);
        setMyJobs([]);
        setMyApplications([]);
        setIncomingApplications([]);
        setWorkerChats([]);
        setEmployerChats([]);
        setSavedJobIds(new Set());
        setSavedOnlyFilter(false);
        setActiveTab('board');
        setActiveChatId(null);
        setApplyTargetJob(null);
      }
    });
    return unsub;
  }, []);

  // Load user profile + private info once signed in and detect first-time vs returning account
  const loadUserProfile = async (
    uid: string,
    source: 'login' | 'saved' = 'login'
  ) => {
    setProfileLoading(true);
    try {
      const pubRef = doc(db, 'users', uid);
      let pubSnap;
      try {
        pubSnap = await getDoc(pubRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }

      const privRef = doc(db, 'users', uid, 'private', 'info');
      let privSnap;
      try {
        privSnap = await getDoc(privRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${uid}/private/info`);
      }

      const privData =
        privSnap && privSnap.exists()
          ? (privSnap.data() as UserPrivateInfo)
          : null;
      setPrivateInfo(privData);

      const hasValidPhone =
        !!privData?.phone && privData.phone.replace(/\D/g, '').length >= 7;

      if (pubSnap && pubSnap.exists()) {
        const data = pubSnap.data() as UserPublicProfile;
        setProfile(data);
        if (data.preferredLanguage && TRANSLATIONS[data.preferredLanguage]) {
          handleLanguageChange(data.preferredLanguage);
        }
        if (hasValidPhone) {
          setOnboardingOpen(false);
          setLoginKind(source === 'saved' ? 'first_time' : 'returning');
          setActiveTab((prev) => {
            if (data.role === 'shopper' && prev === 'board') return 'post';
            if (data.role === 'worker' && prev === 'post') return 'board';
            return prev;
          });
        } else {
          setLoginKind('first_time');
          if (!hasPendingJobDraftPublish()) {
            setOnboardingOpen(true);
          }
        }
      } else {
        setProfile(null);
        setLoginKind('first_time');
        if (!hasPendingJobDraftPublish()) {
          setOnboardingOpen(true);
        }
      }
    } finally {
      setProfileLoading(false);
    }
  };

  const uid = user?.uid || null;
  const activeRole: UserRole | null = user ? profile?.role || pendingRole : null;
  const isShopperMode = activeRole === 'shopper';
  const isWorkerMode = activeRole === 'worker';

  // Strictly enforce role separation on active tab
  useEffect(() => {
    if (isShopperMode && activeTab === 'board') {
      setActiveTab('post');
    } else if (isWorkerMode && activeTab === 'post') {
      setActiveTab('board');
    }
  }, [isShopperMode, isWorkerMode, activeTab]);

  // Progressive location autocomplete for Work Board manual area fallback
  useEffect(() => {
    const q = manualAreaInput.trim();
    if (q.length < 2) {
      setManualAreaSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await autocompletePlacesClient(q, profile?.city || '', 10);
        if (!cancelled) setManualAreaSuggestions(res.suggestions || []);
      } catch {
        if (!cancelled) setManualAreaSuggestions([]);
      }
    }, 240);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [manualAreaInput, profile?.city]);

  // Auto-enable live GPS if permission was already granted by this browser
  useEffect(() => {
    if (!authReady || typeof navigator === 'undefined') return;
    if ('permissions' in navigator && typeof navigator.permissions?.query === 'function') {
      navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((status) => {
          if (status.state === 'granted') {
            setGpsWatching(true);
            setNearbyActive(true);
          }
        })
        .catch(() => {
          // Ignore unsupported permissions query
        });
    }
  }, [authReady]);

  // Auto-anchor signed-in worker's Work Board to their saved city/area so other cities are hidden
  const lastAnchoredProfileLocRef = useRef<string>('');
  useEffect(() => {
    if (!isWorkerMode || !profile?.city) return;
    const locKey = `${profile.area || ''}|${profile.city}`.trim().toLowerCase();
    if (!locKey || lastAnchoredProfileLocRef.current === locKey) return;
    lastAnchoredProfileLocRef.current = locKey;

    if (gpsWatching) return;

    const cityNorm = profile.city.trim().toLowerCase();
    const areaNorm = (profile.area || '').trim().toLowerCase();

    const exactLocal = KNOWN_INDIA_PLACES.find(
      (p) =>
        p.city.toLowerCase().includes(cityNorm) &&
        areaNorm &&
        (p.area.toLowerCase().includes(areaNorm) ||
          p.primaryName.toLowerCase().includes(areaNorm) ||
          (p.aliases || []).some((a) => a.toLowerCase().includes(areaNorm)))
    );
    const cityFallback =
      exactLocal ||
      KNOWN_INDIA_PLACES.find((p) => p.city.toLowerCase().includes(cityNorm)) ||
      INDIA_CITY_DIRECTORY.find((c) => c.city.toLowerCase().includes(cityNorm));

    if (cityFallback) {
      const nextCenter = { lat: cityFallback.lat, lng: cityFallback.lng };
      const label =
        'fullLabel' in cityFallback
          ? cityFallback.fullLabel
          : `${cityFallback.city}, ${cityFallback.state}`;
      setWorkerCoords(nextCenter);
      queryCenterRef.current = nextCenter;
      setQueryCenter(nextCenter);
      setManualAreaLabel(label);
      setNearbyActive(true);
    }

    if (!exactLocal) {
      let cancelled = false;
      const queryStr = [profile.area, profile.city].filter(Boolean).join(', ');
      autocompletePlacesClient(queryStr, profile.city, 1)
        .then((res) => {
          if (cancelled || !res.suggestions?.[0]) return;
          const top = res.suggestions[0];
          const nextCenter = { lat: top.lat, lng: top.lng };
          setWorkerCoords(nextCenter);
          queryCenterRef.current = nextCenter;
          setQueryCenter(nextCenter);
          setManualAreaLabel(top.fullLabel);
          setNearbyActive(true);
        })
        .catch(() => {
          // keep synchronous directory fallback
        });
      return () => {
        cancelled = true;
      };
    }
  }, [isWorkerMode, profile?.city, profile?.area, gpsWatching]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (manualAreaBoxRef.current && !manualAreaBoxRef.current.contains(e.target as Node)) {
        setManualSuggestionsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (!authReady || !uid) return;
    loadUserProfile(uid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, uid]);

  // Public open-jobs listener (works for both signed-out visitors and signed-in users)
  useEffect(() => {
    if (!authReady) return;

    const unsubOpenJobs = onSnapshot(
      query(collection(db, 'jobs'), where('status', '==', 'open'), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<JobPosting, 'id'>) }))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setOpenJobs(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'jobs')
    );

    return () => {
      unsubOpenJobs();
    };
  }, [authReady]);

  // Per-user Firestore listeners (only attached when authenticated)
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubMyJobs = onSnapshot(
      query(collection(db, 'jobs'), where('employerId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<JobPosting, 'id'>) }))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setMyJobs(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'jobs')
    );

    const unsubMyApps = onSnapshot(
      query(collection(db, 'applications'), where('workerId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<JobApplication, 'id'>) }))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setMyApplications(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'applications')
    );

    const unsubIncomingApps = onSnapshot(
      query(collection(db, 'applications'), where('employerId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<JobApplication, 'id'>) }))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setIncomingApplications(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'applications')
    );

    const unsubWorkerChats = onSnapshot(
      query(collection(db, 'chats'), where('workerId', '==', uid), limit(50)),
      (snap) => {
        setWorkerChats(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatThread, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chats')
    );

    const unsubEmployerChats = onSnapshot(
      query(collection(db, 'chats'), where('employerId', '==', uid), limit(50)),
      (snap) => {
        setEmployerChats(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatThread, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chats')
    );

    const unsubSavedJobs = onSnapshot(
      query(collection(db, 'users', uid, 'savedJobs'), limit(50)),
      (snap) => {
        setSavedJobIds(new Set(snap.docs.map((d) => d.id)));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/savedJobs`)
    );

    return () => {
      unsubMyJobs();
      unsubMyApps();
      unsubIncomingApps();
      unsubWorkerChats();
      unsubEmployerChats();
      unsubSavedJobs();
    };
  }, [authReady, uid]);

  // Watch live GPS only while Work Board is open and GPS mode is active (works signed-in or signed-out; never writes to Firestore)
  useEffect(() => {
    if (!authReady || activeTab !== 'board' || !gpsWatching) return;
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsStatus('unavailable');
      setGpsWatching(false);
      setShowManualArea(true);
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const nextLat = pos.coords.latitude;
        const nextLng = pos.coords.longitude;
        setWorkerCoords({ lat: nextLat, lng: nextLng });
        setManualAreaLabel(null);
        setGpsStatus('active');
        setNearbyActive(true);
        const prevCenter = queryCenterRef.current;
        if (!prevCenter || computeDistanceKm(prevCenter.lat, prevCenter.lng, nextLat, nextLng) >= 1) {
          const nextCenter = { lat: nextLat, lng: nextLng };
          queryCenterRef.current = nextCenter;
          setQueryCenter(nextCenter);
          reverseGeocodeClient(nextLat, nextLng)
            .then((geo) => {
              if (geo?.label) setManualAreaLabel(geo.label);
            })
            .catch(() => {
              // ignore label lookup failure
            });
        }
      },
      (err) => {
        setGpsWatching(false);
        setShowManualArea(true);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsStatus('denied');
        } else {
          setGpsStatus('unavailable');
        }
      },
      { enableHighAccuracy: false, maximumAge: 60000, timeout: 12000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [authReady, activeTab, gpsWatching]);

  // Parallel geohashQueryBounds queries when Near Me is active (works signed-in or signed-out)
  useEffect(() => {
    if (!authReady || !nearbyActive || !queryCenter) {
      setNearbyJobs([]);
      return;
    }

    let cancelled = false;
    setNearbyLoading(true);

    const runGeoQuery = async () => {
      try {
        const bounds = getGeohashBounds(queryCenter.lat, queryCenter.lng, radiusKm);
        const snapshots = await Promise.all(
          bounds.map(([startHash, endHash]) =>
            getDocs(
              query(
                collection(db, 'jobs'),
                where('status', '==', 'open'),
                orderBy('geohash'),
                startAt(startHash),
                endAt(endHash),
                limit(50)
              )
            )
          )
        );
        if (cancelled) return;

        const merged = new Map<string, JobPosting>();
        for (const snap of snapshots) {
          for (const d of snap.docs) {
            merged.set(d.id, { id: d.id, ...(d.data() as Omit<JobPosting, 'id'>) });
          }
        }
        setIndexWarningUrl(null);
        setNearbyJobs(Array.from(merged.values()));
      } catch (err: unknown) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        const code = (err as { code?: string })?.code || '';
        if (code === 'failed-precondition' || msg.toLowerCase().includes('index')) {
          const urlMatch = msg.match(/https:\/\/console\.firebase\.google\.com[^\s)]+/);
          setIndexWarningUrl(urlMatch ? urlMatch[0] : 'INDEX_REQUIRED');
        } else {
          handleFirestoreError(err, OperationType.LIST, 'jobs');
        }
      } finally {
        if (!cancelled) {
          setNearbyLoading(false);
        }
      }
    };

    runGeoQuery();
    return () => {
      cancelled = true;
    };
  }, [authReady, nearbyActive, queryCenter, radiusKm]);

  const handleStartLiveLocation = () => {
    setManualAreaError(null);
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsStatus('unavailable');
      setGpsWatching(false);
      setShowManualArea(true);
      return;
    }
    setGpsStatus('locating');
    setGpsWatching(true);
    setNearbyActive(true);
  };

  const handleSliderRadiusChange = (nextKm: number) => {
    setRadiusKm(nextKm);
    if (workerCoords) {
      setNearbyActive(true);
    } else {
      handleStartLiveLocation();
    }
  };

  const handleShowAll = () => {
    setNearbyActive(false);
  };

  const handleSelectManualPlace = (place: PlaceSuggestion) => {
    setGpsWatching(false);
    setGpsStatus('idle');
    setManualAreaError(null);
    const nextCenter = { lat: place.lat, lng: place.lng };
    setWorkerCoords(nextCenter);
    queryCenterRef.current = nextCenter;
    setQueryCenter(nextCenter);
    setManualAreaLabel(place.fullLabel);
    setManualAreaInput(place.fullLabel);
    setManualSuggestionsOpen(false);
    setNearbyActive(true);
    setShowManualArea(false);
    saveRecentPlace({
      id: place.id,
      primaryName: place.primaryName,
      secondaryLabel: place.secondaryLabel,
      fullLabel: place.fullLabel,
      city: place.city,
      area: place.area,
      state: place.state,
      pincode: place.pincode,
      lat: place.lat,
      lng: place.lng,
      placeType: place.source,
    });
  };

  const handleManualAreaSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const q = manualAreaInput.trim();
    if (!q) return;
    setManualAreaLoading(true);
    setManualAreaError(null);
    try {
      const auto = await autocompletePlacesClient(q, '', 5);
      if (auto.suggestions.length > 0) {
        handleSelectManualPlace(auto.suggestions[0]);
      } else {
        const geo = await geocodeAddressClient(q);
        setGpsWatching(false);
        setGpsStatus('idle');
        const nextCenter = { lat: geo.lat, lng: geo.lng };
        setWorkerCoords(nextCenter);
        queryCenterRef.current = nextCenter;
        setQueryCenter(nextCenter);
        setManualAreaLabel(geo.label);
        setManualSuggestionsOpen(false);
        setNearbyActive(true);
        setShowManualArea(false);
      }
    } catch (err: unknown) {
      setManualAreaError(err instanceof Error ? err.message : String(err));
    } finally {
      setManualAreaLoading(false);
    }
  };

  const allThreads = useMemo(() => {
    const map = new Map<string, ChatThread>();
    for (const c of [...workerChats, ...employerChats]) {
      map.set(c.id, c);
    }
    return Array.from(map.values()).sort(
      (a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt)
    );
  }, [workerChats, employerChats]);

  const handleQuickPickCity = (city: { label: string; lat: number; lng: number }) => {
    setGpsWatching(false);
    setGpsStatus('idle');
    setManualAreaError(null);
    const nextCenter = { lat: city.lat, lng: city.lng };
    setWorkerCoords(nextCenter);
    queryCenterRef.current = nextCenter;
    setQueryCenter(nextCenter);
    setManualAreaLabel(city.label);
    setNearbyActive(true);
    setShowManualArea(false);
  };

  const filteredJobs = useMemo<JobWithDistance[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const useNearbyFilter = nearbyActive && !!workerCoords;

    // In worker mode without resolved coords yet (and not using sample data), do not show distant cities
    if (isWorkerMode && !workerCoords && !useSamplePreview) {
      return [];
    }

    let pool: JobPosting[];
    if (useSamplePreview) {
      pool = sampleJobs;
    } else if (useNearbyFilter) {
      // Merge geohash query results + live openJobs stream, then strictly enforce radiusKm
      const deduped = new Map<string, JobPosting>();
      for (const j of nearbyJobs) deduped.set(j.id, j);
      for (const j of openJobs) deduped.set(j.id, j);
      pool = Array.from(deduped.values());
    } else {
      pool = openJobs;
    }

    const results: JobWithDistance[] = [];
    for (const job of pool) {
      if (savedOnlyFilter && user && !savedJobIds.has(job.id)) continue;
      if (scheduleFilter !== 'all' && job.scheduleType !== scheduleFilter) continue;
      if (selectedWageTypes.length > 0 && !selectedWageTypes.includes(job.wageType)) continue;
      if (categoryFilter !== 'all' && job.category !== categoryFilter) continue;
      if (q) {
        const hay = `${job.title} ${job.description} ${job.shopName} ${job.city} ${job.area} ${job.locationLabel || ''} ${job.pincode || ''}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }

      const hasCoords = typeof job.lat === 'number' && typeof job.lng === 'number';
      let distanceKm: number | null = null;
      if (workerCoords && hasCoords) {
        distanceKm = computeDistanceKm(
          workerCoords.lat,
          workerCoords.lng,
          job.lat as number,
          job.lng as number
        );
      }

      if (useNearbyFilter || isWorkerMode) {
        if (!hasCoords || distanceKm === null || distanceKm > radiusKm) {
          continue;
        }
      }

      results.push({ ...job, distanceKm });
    }

    if (workerCoords) {
      results.sort((a, b) => {
        if (a.distanceKm !== null && b.distanceKm !== null) {
          return a.distanceKm - b.distanceKm;
        }
        if (a.distanceKm !== null) return -1;
        if (b.distanceKm !== null) return 1;
        return toMillis(b.createdAt) - toMillis(a.createdAt);
      });
    }

    return results;
  }, [
    useSamplePreview,
    sampleJobs,
    openJobs,
    nearbyJobs,
    nearbyActive,
    workerCoords,
    isWorkerMode,
    radiusKm,
    searchQuery,
    scheduleFilter,
    selectedWageTypes,
    categoryFilter,
    savedOnlyFilter,
    user,
    savedJobIds,
  ]);

  const openChatThread = async (params: {
    jobId: string;
    jobTitle: string;
    employerId: string;
    employerName: string;
    workerId: string;
    workerName: string;
  }) => {
    if (!uid) return;
    if (params.workerId === params.employerId) return;

    const chatId = `${params.jobId}_${params.workerId}`;
    const existing = allThreads.find((th) => th.id === chatId);
    if (!existing) {
      const path = `chats/${chatId}`;
      try {
        await setDoc(doc(db, 'chats', chatId), {
          jobId: params.jobId,
          jobTitle: sanitizeText(params.jobTitle, BLUEPRINT_LIMITS.JOB_TITLE_MAX),
          employerId: params.employerId,
          employerName: sanitizeText(params.employerName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
          workerId: params.workerId,
          workerName: sanitizeText(params.workerName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
          lastMessage: '',
          lastSenderId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
    setActiveChatId(chatId);
    setActiveTab('messages');
  };

  const handleToggleSaveJob = async (target: JobPosting) => {
    if (!uid) {
      openAuthForJobAction(t.signInReasonSave, 'save', target);
      return;
    }
    const saveRef = doc(db, 'users', uid, 'savedJobs', target.id);
    const savePath = `users/${uid}/savedJobs/${target.id}`;
    try {
      if (savedJobIds.has(target.id)) {
        await deleteDoc(saveRef);
      } else {
        await setDoc(saveRef, {
          jobId: target.id,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, savePath);
    }
  };

  const handleOpenAuth = (
    role: UserRole,
    reason: string | null = null,
    method: 'google' | 'phone' | 'email' = 'google',
    prefillPhone = ''
  ) => {
    setPendingRole(role);
    setAuthReason(reason);
    setAuthDefaultMethod(method);
    setAuthPrefillPhone(prefillPhone);
    setAuthModalOpen(true);
  };

  const openAuthForJobAction = (
    reason: string,
    action: GatedJobAction,
    job: JobPosting
  ) => {
    setPendingRole('worker');
    setAuthReason(reason);
    setAuthDefaultMethod('google');
    setAuthPrefillPhone('');
    setPendingAction({ type: action, job });
    setAuthModalOpen(true);
  };

  const openAuthForTab = (
    reason: string,
    tab: 'post' | 'activity' | 'messages',
    role: UserRole,
    method: 'google' | 'phone' | 'email' = 'google',
    prefillPhone = ''
  ) => {
    setPendingRole(role);
    setAuthReason(reason);
    setAuthDefaultMethod(method);
    setAuthPrefillPhone(prefillPhone);
    setPendingAction({ type: tab });
    setAuthModalOpen(true);
  };

  const handleTabNavigation = (tab: ActiveTab) => {
    if (tab === 'board' && isShopperMode) {
      setActiveTab('post');
      return;
    }
    if (tab === 'post' && isWorkerMode) {
      setActiveTab('board');
      return;
    }
    if (tab === 'board' || tab === 'post') {
      setActiveTab(tab);
      return;
    }
    if (!user) {
      if (tab === 'activity') openAuthForTab(t.signInReasonActivity, 'activity', 'worker');
      if (tab === 'messages') openAuthForTab(t.signInReasonMessages, 'messages', 'worker');
      return;
    }
    setActiveTab(tab);
  };

  // Resume pending guest action on the exact same job once signed in & profile ready
  useEffect(() => {
    if (!user || !profile || onboardingOpen || !pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    setAuthReason(null);

    if (action.type === 'post' || action.type === 'activity' || action.type === 'messages') {
      setActiveTab(action.type);
      return;
    }

    const job = action.job;
    setActiveTab('board');
    setTimeout(() => {
      document.getElementById(`job-card-${job.id}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 120);

    if (action.type === 'apply') {
      if (job.employerId !== user.uid) {
        setApplyTargetJob(job);
      }
    } else if (action.type === 'chat') {
      openChatThread({
        jobId: job.id,
        jobTitle: job.title,
        employerId: job.employerId,
        employerName: job.employerName,
        workerId: user.uid,
        workerName: profile.displayName || user.displayName || user.email || 'Worker',
      });
    } else if (action.type === 'call') {
      setAutoRevealDetailsPhone(true);
      setDetailsJob(job);
    } else if (action.type === 'save') {
      if (!savedJobIds.has(job.id)) {
        handleToggleSaveJob(job);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, profile, onboardingOpen, pendingAction]);

  const handleCloseRecruitment = async (target: JobPosting) => {
    if (!uid || target.employerId !== uid) return;
    const path = `jobs/${target.id}`;
    try {
      await updateDoc(doc(db, 'jobs', target.id), {
        status: 'filled',
        updatedAt: serverTimestamp(),
      });
      if (detailsJob?.id === target.id) {
        setDetailsJob(null);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setPendingAction(null);
    setAuthReason(null);
    setLoginKind(null);
    setOnboardingOpen(false);
    setSavedOnlyFilter(false);
    setActiveTab('board');
    setActiveChatId(null);
  };

  const handleCancelRegistration = async () => {
    setOnboardingOpen(false);
    clearPendingJobDraftFlag();
    await handleSignOut();
  };

  const hasValidSavedPhone =
    !!privateInfo?.phone && privateInfo.phone.replace(/\D/g, '').length >= 7;

  return (
    <div id="top" className="min-h-screen bg-slate-50 text-slate-900 pb-20 md:pb-12">
      {/* Top Bar: Strict 3-Zone Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab(isShopperMode ? 'post' : 'board');
            }}
            className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            {t.brand}
          </a>

          {/* Zone 2: Role-specific concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {!isShopperMode && (
              <button
                type="button"
                onClick={() => handleTabNavigation('board')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeTab === 'board'
                    ? 'border-teal-700 text-slate-900 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {t.navWorkBoard}
              </button>
            )}
            {!isWorkerMode && (
              <button
                type="button"
                onClick={() => handleTabNavigation('post')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeTab === 'post'
                    ? 'border-teal-700 text-slate-900 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {t.navPostWork}
              </button>
            )}
            <button
              type="button"
              onClick={() => handleTabNavigation('activity')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'activity'
                  ? 'border-teal-700 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {t.navMyActivity}
            </button>
            <button
              type="button"
              onClick={() => handleTabNavigation('messages')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'messages'
                  ? 'border-teal-700 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {t.navMessages}
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => setOnboardingOpen(true)}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <UserCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                <span className="max-w-[140px] truncate">
                  {profile?.displayName || user.email || user.phoneNumber || 'Profile'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleOpenAuth('worker')}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {t.signIn}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Secondary Toolbar: Language Switcher & Account Context */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto">
            <Globe className="w-4 h-4 text-slate-400 shrink-0" />
            <div className="flex items-center gap-1">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => handleLanguageChange(lang.code)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[32px] ${
                    language === lang.code
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {lang.nativeLabel}
                </button>
              ))}
            </div>
          </div>

          {user && (
            <div className="flex items-center gap-4 text-xs text-slate-600">
              {profile && (
                <span>
                  <strong className="text-teal-800">
                    {profile.role === 'shopper' ? t.shopperModeBadge : t.workerModeBadge}
                  </strong>{' '}
                  · <strong className="text-slate-800">{profile.city}</strong>
                </span>
              )}
              <button
                type="button"
                onClick={() => setOnboardingOpen(true)}
                className="font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap"
              >
                {profile?.role === 'shopper'
                  ? t.switchToWorkerBtn
                  : profile?.role === 'worker'
                    ? t.switchToShopperBtn
                    : t.switchRoleBtn}
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.signOut}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      {!authReady ? (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="h-48 bg-white border border-slate-200 rounded-2xl animate-pulse" />
        </div>
      ) : (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {user && profileLoading && !profile ? (
            <div className="h-48 bg-white border border-slate-200 rounded-2xl animate-pulse" />
          ) : (
            <>
              {activeTab === 'board' && !isShopperMode && (
                <div className="space-y-5">
                  {!user ? (
                    <div className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                        <img
                          src="/src/assets/images/indian_shopkeeper_hero_1796911109812.jpg"
                          alt={t.brand}
                          referrerPolicy="no-referrer"
                          className="w-full sm:w-44 h-28 object-cover rounded-xl border border-slate-700 shrink-0"
                        />
                        <div>
                          <h1 className="text-lg sm:text-xl font-bold">{t.signedOutBannerTitle}</h1>
                          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
                            {t.signedOutBannerSub}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenAuth('worker', null)}
                          className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-900 bg-teal-400 hover:bg-teal-300 rounded-xl transition-colors whitespace-nowrap"
                        >
                          {t.createFreeAccountBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTabNavigation('post')}
                          className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition-colors whitespace-nowrap"
                        >
                          {t.navPostWork}
                        </button>
                      </div>
                    </div>
                  ) : profile ? (
                    <div className="bg-white border border-teal-200 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                        <img
                          src="/src/assets/images/indian_worker_team_1796911111100.jpg"
                          alt={profile.displayName}
                          referrerPolicy="no-referrer"
                          className="w-full sm:w-36 h-24 object-cover rounded-xl border border-slate-200 shrink-0"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-teal-800">
                            <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                            <span>{t.workerModeBadge}</span>
                            <span aria-hidden="true">·</span>
                            <span>{profile.city}</span>
                            {(privateInfo?.phone || user.phoneNumber) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 font-mono-num">
                                  <Phone className="w-3 h-3" />
                                  {privateInfo?.phone || user.phoneNumber}
                                </span>
                              </>
                            )}
                          </div>
                          <h1 className="text-lg sm:text-xl font-bold text-slate-900 mt-1">
                            {(loginKind === 'first_time'
                              ? t.firstTimeWelcomeTitle
                              : t.returningWelcomeTitle
                            ).replace('{name}', profile.displayName)}
                          </h1>
                          <p className="text-xs sm:text-sm text-slate-600 mt-1">
                            {t.signedInDashboardSub}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleTabNavigation('activity')}
                          className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap"
                        >
                          <ClipboardList className="w-4 h-4 shrink-0" />
                          <span>{t.navMyActivity}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTabNavigation('messages')}
                          className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap"
                        >
                          <MessageSquare className="w-4 h-4 text-teal-700 shrink-0" />
                          <span>{t.navMessages}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setOnboardingOpen(true)}
                          className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl transition-colors whitespace-nowrap"
                        >
                          <UserCircle2 className="w-4 h-4 shrink-0" />
                          <span>{t.editProfilePhoneBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors whitespace-nowrap"
                        >
                          <LogOut className="w-4 h-4 shrink-0" />
                          <span>{t.signOut}</span>
                        </button>
                      </div>
                    </div>
                  ) : null}
                  {/* Near Me Live Location Bar: GPS + Range Slider + View Toggle */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                          <MapPin className="w-4 h-4 text-teal-700" />
                          <span>{t.nearMeTitle}</span>
                        </span>

                        <button
                          type="button"
                          onClick={handleStartLiveLocation}
                          className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap ${
                            gpsWatching && nearbyActive
                              ? 'bg-teal-700 text-white'
                              : 'bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100'
                          }`}
                        >
                          {gpsStatus === 'locating' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                          ) : (
                            <LocateFixed className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>
                            {gpsStatus === 'locating'
                              ? t.locatingBtn
                              : t.useLiveLocationBtn}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowManualArea((prev) => !prev)}
                          className="min-h-[40px] px-3 py-2 text-xs font-semibold text-teal-800 bg-slate-100 hover:bg-slate-200 rounded-xl whitespace-nowrap"
                        >
                          {t.setAreaBtn}
                        </button>

                        {/* Clean Line & Circle Radius Range Slider */}
                        <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 min-h-[40px]">
                          <input
                            type="range"
                            min={5}
                            max={50}
                            step={5}
                            value={radiusKm}
                            aria-label={t.withinRadiusLabel.replace('{km}', String(radiusKm))}
                            onChange={(e) => handleSliderRadiusChange(Number(e.target.value))}
                            className="w-28 sm:w-36 accent-teal-700 cursor-pointer"
                          />
                          <span className="text-xs font-semibold text-slate-800 font-mono-num whitespace-nowrap">
                            {nearbyActive || isWorkerMode
                              ? t.withinRadiusLabel.replace('{km}', String(radiusKm))
                              : t.allDistancesOption}
                          </span>
                          {nearbyActive && !isWorkerMode && (
                            <button
                              type="button"
                              onClick={handleShowAll}
                              title={t.allDistancesOption}
                              className="text-[11px] font-semibold text-teal-700 hover:text-teal-900 underline whitespace-nowrap"
                            >
                              {t.allDistancesOption}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* List / Map View Toggle */}
                      <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl self-start lg:self-auto">
                        <button
                          type="button"
                          onClick={() => setViewMode('list')}
                          className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                            viewMode === 'list'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <List className="w-3.5 h-3.5" />
                          <span>{t.listViewBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewMode('map')}
                          className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                            viewMode === 'map'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <MapIcon className="w-3.5 h-3.5" />
                          <span>{t.mapViewBtn}</span>
                        </button>
                      </div>
                    </div>

                    {workerCoords && nearbyActive && (
                      <p className="text-xs text-teal-800 font-medium flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                        <span>
                          {t.locationStrictNote
                            .replace('{km}', String(radiusKm))
                            .replace('{area}', manualAreaLabel || profile?.city || t.nearMeTitle)}
                        </span>
                      </p>
                    )}

                    {(gpsStatus === 'denied' || gpsStatus === 'unavailable') && (
                      <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                        <span>
                          {gpsStatus === 'denied' ? t.gpsDeniedMsg : t.gpsUnavailableMsg}
                        </span>
                      </div>
                    )}

                    {(showManualArea || gpsStatus === 'denied' || gpsStatus === 'unavailable') && (
                      <div className="space-y-2.5" ref={manualAreaBoxRef}>
                        <div className="relative">
                          <form onSubmit={handleManualAreaSubmit} className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={manualAreaInput}
                              onFocus={() => setManualSuggestionsOpen(true)}
                              onChange={(e) => {
                                setManualAreaInput(e.target.value);
                                setManualSuggestionsOpen(true);
                              }}
                              placeholder={t.manualAreaFallback}
                              className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
                            />
                            <select
                              value=""
                              onChange={(e) => {
                                const picked = INDIA_CITY_DIRECTORY.find(
                                  (c) => c.city === e.target.value
                                );
                                if (picked) {
                                  handleQuickPickCity({
                                    label: `${picked.city}, ${picked.state}`,
                                    lat: picked.lat,
                                    lng: picked.lng,
                                  });
                                }
                              }}
                              className="px-3 py-2.5 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                            >
                              <option value="">{t.selectCityOption}</option>
                              {INDIA_CITY_DIRECTORY.map((c) => (
                                <option key={c.city} value={c.city}>
                                  {c.city} ({c.state})
                                </option>
                              ))}
                            </select>
                            <button
                              type="submit"
                              disabled={manualAreaLoading || !manualAreaInput.trim()}
                              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-xl whitespace-nowrap"
                            >
                              {manualAreaLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                              <span>{t.setAreaBtn}</span>
                            </button>
                          </form>

                          {manualSuggestionsOpen &&
                            (manualAreaInput.trim().length >= 2
                              ? manualAreaSuggestions.length > 0
                              : getRecentPlaces().length > 0) && (
                              <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden max-h-60 overflow-y-auto">
                                <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 text-[11px] font-semibold text-slate-500">
                                  {manualAreaInput.trim().length < 2
                                    ? t.recentUsedLabel
                                    : `${t.placeSuggestionsHint} (${manualAreaSuggestions.length})`}
                                </div>
                                {(manualAreaInput.trim().length < 2
                                  ? getRecentPlaces().map((r) => ({
                                      ...r,
                                      source: 'directory' as const,
                                    }))
                                  : manualAreaSuggestions
                                ).map((place) => (
                                  <button
                                    key={place.id}
                                    type="button"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      handleSelectManualPlace(place);
                                    }}
                                    className="w-full text-left px-3.5 py-2.5 hover:bg-teal-50 border-b border-slate-100 last:border-b-0 flex items-start gap-2.5 transition-colors"
                                  >
                                    <MapPin className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                                    <div className="min-w-0 flex-1">
                                      <div className="text-xs font-semibold text-slate-900 truncate">
                                        {place.primaryName}
                                      </div>
                                      <div className="text-[11px] text-slate-500 truncate">
                                        {place.secondaryLabel}
                                      </div>
                                    </div>
                                    {place.pincode && (
                                      <span className="text-[10px] font-mono-num font-semibold text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded shrink-0">
                                        {place.pincode}
                                      </span>
                                    )}
                                  </button>
                                ))}
                              </div>
                            )}
                        </div>
                      </div>
                    )}

                    {manualAreaError && (
                      <p className="text-xs text-red-700">{manualAreaError}</p>
                    )}

                    {indexWarningUrl && nearbyActive && !useSamplePreview && (
                      <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
                        Firestore index for geohash nearby search is not built yet. Showing client-filtered results.{' '}
                        {indexWarningUrl !== 'INDEX_REQUIRED' && (
                          <a
                            href={indexWarningUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold underline text-amber-900"
                          >
                            Create index in Firebase Console
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Clean Dropdown Filter Toolbar (Search + Work Type + Pay Basis + Work Date) */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                      <div className="relative md:col-span-5">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 z-10" />
                        <AutocompleteInput
                          historyKey="search_query"
                          value={searchQuery}
                          onChange={(val) => {
                            setSearchQuery(val);
                            if (val.trim().length >= 3) {
                              saveFieldHistory('search_query', val.trim());
                            }
                          }}
                          recentLabel={t.recentUsedLabel}
                          placeholder={t.searchPlaceholder}
                          className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      </div>

                      <select
                        aria-label={t.workTypeFilterLabel}
                        value={categoryFilter}
                        onChange={(e) =>
                          setCategoryFilter(e.target.value as 'all' | JobCategory)
                        }
                        className="md:col-span-3 px-3 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                      >
                        <option value="all">{t.allCategories}</option>
                        {(Object.keys(t.categories) as JobCategory[]).map((cat) => (
                          <option key={cat} value={cat}>
                            {t.categories[cat]}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label={t.payBasisFilterLabel}
                        value={selectedWageTypes[0] || 'all'}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSelectedWageTypes(val === 'all' ? [] : [val as WageType]);
                        }}
                        className="md:col-span-2 px-3 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                      >
                        <option value="all">{t.allRates}</option>
                        {(['daily', 'monthly', 'hourly', 'festival'] as WageType[]).map((wt) => (
                          <option key={wt} value={wt}>
                            {t.wageTypes[wt]}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label={t.whenFilterLabel}
                        value={scheduleFilter}
                        onChange={(e) => setScheduleFilter(e.target.value as 'all' | ScheduleType)}
                        className="md:col-span-2 px-3 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                      >
                        <option value="all">{t.allDates}</option>
                        {(
                          [
                            'today',
                            'tomorrow',
                            'day_after',
                            'specific_date',
                            'date_range',
                          ] as ScheduleType[]
                        ).map((sched) => (
                          <option key={sched} value={sched}>
                            {t.schedules[sched]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer min-h-[36px]">
                        <input
                          type="checkbox"
                          checked={autoTranslate}
                          onChange={(e) => setAutoTranslate(e.target.checked)}
                          className="w-4 h-4 accent-teal-700 rounded"
                        />
                        <span>{t.aiAutoTranslateToggle}</span>
                      </label>

                      <div className="flex items-center gap-2">
                        {user && (
                          <button
                            type="button"
                            onClick={() => setSavedOnlyFilter((prev) => !prev)}
                            aria-pressed={savedOnlyFilter}
                            className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                              savedOnlyFilter
                                ? 'bg-amber-500 text-white border-amber-500'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <Bookmark className="w-3.5 h-3.5 shrink-0" />
                            <span>{t.savedOnlyFilterBtn}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setHelperJobContext(null);
                            setHelperOpen(true);
                          }}
                          className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                        >
                          <ShieldCheck className="w-4 h-4 shrink-0" />
                          <span>{t.helperBotTitle}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {useSamplePreview && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-amber-900">
                      <span className="font-medium">{t.sampleDataActiveNote}</span>
                      <button
                        type="button"
                        onClick={() => setUseSamplePreview(false)}
                        className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100 rounded-lg shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{t.closeBtn}</span>
                      </button>
                    </div>
                  )}

                  {/* Jobs List or Map View */}
                  {nearbyLoading && nearbyActive && !useSamplePreview ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {[1, 2, 3].map((idx) => (
                        <div
                          key={idx}
                          className="h-56 bg-white border border-slate-200 rounded-2xl animate-pulse"
                        />
                      ))}
                    </div>
                  ) : filteredJobs.length === 0 ? (
                    nearbyActive && workerCoords ? (
                      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-xl mx-auto">
                        <MapPin className="w-8 h-8 text-slate-400 mx-auto mb-3" />
                        <h2 className="text-lg font-bold text-slate-900">
                          {t.noWorkWithinRadius.replace('{radius}', String(radiusKm))}
                        </h2>
                        <p className="text-sm text-slate-600 mt-1">{t.noJobsSub}</p>
                        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                          {radiusKm < 50 && (
                            <button
                              type="button"
                              onClick={() => setRadiusKm(Math.min(50, radiusKm + 15))}
                              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
                            >
                              <span>
                                {t.widenRadiusBtn.replace(
                                  '{nextRadius}',
                                  String(Math.min(50, radiusKm + 15))
                                )}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setShowManualArea(true)}
                            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl"
                          >
                            <span>{t.changeAreaBtn}</span>
                          </button>
                          {!isWorkerMode && (
                            <button
                              type="button"
                              onClick={handleShowAll}
                              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl"
                            >
                              <span>{t.showAllJobsBtn}</span>
                            </button>
                          )}
                          {!useSamplePreview && (
                            <button
                              type="button"
                              onClick={() => setUseSamplePreview(true)}
                              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl"
                            >
                              <Database className="w-4 h-4" />
                              <span>{t.sampleDataBannerBtn}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-xl mx-auto">
                        <Briefcase className="w-8 h-8 text-slate-400 mx-auto mb-3" />
                        <h2 className="text-lg font-bold text-slate-900">
                          {isWorkerMode && !workerCoords ? t.setLocationToSeeWorkTitle : t.noJobsFound}
                        </h2>
                        <p className="text-sm text-slate-600 mt-1">{t.noJobsSub}</p>
                        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                          {isWorkerMode && (
                            <button
                              type="button"
                              onClick={() => setShowManualArea(true)}
                              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
                            >
                              <MapPin className="w-4 h-4" />
                              <span>{t.setAreaBtn}</span>
                            </button>
                          )}
                          {!isWorkerMode && (
                            <button
                              type="button"
                              onClick={() => handleTabNavigation('post')}
                              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
                            >
                              <PlusCircle className="w-4 h-4" />
                              <span>{t.navPostWork}</span>
                            </button>
                          )}
                          {!useSamplePreview && (
                            <button
                              type="button"
                              onClick={() => setUseSamplePreview(true)}
                              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl"
                            >
                              <Database className="w-4 h-4" />
                              <span>{t.sampleDataBannerBtn}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  ) : viewMode === 'map' ? (
                    <JobsMapView
                      jobs={filteredJobs}
                      workerCoords={workerCoords}
                      radiusKm={nearbyActive && workerCoords ? radiusKm : undefined}
                      currentUid={user?.uid || null}
                      language={language}
                      autoTranslate={autoTranslate}
                      myApplications={myApplications}
                      savedJobIds={savedJobIds}
                      t={t}
                      onApply={(target) => {
                        if (!user) {
                          openAuthForJobAction(t.signInReasonApply, 'apply', target);
                        } else {
                          setApplyTargetJob(target);
                        }
                      }}
                      onAskSafety={(target) => {
                        setHelperJobContext(target);
                        setHelperOpen(true);
                      }}
                      onToggleSave={handleToggleSaveJob}
                      onViewDetails={(target) => {
                        setAutoRevealDetailsPhone(false);
                        setDetailsJob(target);
                      }}
                      onRequireAuth={(reason, action, target) =>
                        openAuthForJobAction(reason, action, target)
                      }
                      onCloseRecruitment={handleCloseRecruitment}
                      onChat={(target) => {
                        if (!user) {
                          openAuthForJobAction(t.signInReasonChat, 'chat', target);
                          return;
                        }
                        openChatThread({
                          jobId: target.id,
                          jobTitle: target.title,
                          employerId: target.employerId,
                          employerName: target.employerName,
                          workerId: user.uid,
                          workerName:
                            profile?.displayName ||
                            user.displayName ||
                            user.email ||
                            'Worker',
                        });
                      }}
                    />
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {filteredJobs.map((job) => {
                        const myApp = myApplications.find((a) => a.jobId === job.id);
                        return (
                          <JobCard
                            key={job.id}
                            job={job}
                            distanceKm={job.distanceKm}
                            currentUid={user?.uid || null}
                            language={language}
                            autoTranslate={autoTranslate}
                            application={myApp}
                            isSaved={savedJobIds.has(job.id)}
                            t={t}
                            onApply={(target) => {
                              if (!user) {
                                openAuthForJobAction(t.signInReasonApply, 'apply', target);
                              } else {
                                setApplyTargetJob(target);
                              }
                            }}
                            onAskSafety={(target) => {
                              setHelperJobContext(target);
                              setHelperOpen(true);
                            }}
                            onToggleSave={handleToggleSaveJob}
                            onViewDetails={(target) => {
                              setAutoRevealDetailsPhone(false);
                              setDetailsJob(target);
                            }}
                            onRequireAuth={(reason, action, target) =>
                              openAuthForJobAction(reason, action, target)
                            }
                            onCloseRecruitment={handleCloseRecruitment}
                            onChat={(target) => {
                              if (!user) {
                                openAuthForJobAction(t.signInReasonChat, 'chat', target);
                                return;
                              }
                              openChatThread({
                                jobId: target.id,
                                jobTitle: target.title,
                                employerId: target.employerId,
                                employerName: target.employerName,
                                workerId: user.uid,
                                workerName:
                                  profile?.displayName ||
                                  user.displayName ||
                                  user.email ||
                                  'Worker',
                              });
                            }}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'post' && !isWorkerMode && (
                <div className="space-y-6">
                  {user && profile && isShopperMode && (
                    <div className="max-w-3xl mx-auto bg-white border border-teal-200 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                        <img
                          src="/src/assets/images/indian_shopkeeper_hero_1796911109812.jpg"
                          alt={profile.displayName}
                          referrerPolicy="no-referrer"
                          className="w-full sm:w-32 h-20 object-cover rounded-xl border border-slate-200 shrink-0"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-teal-800">
                            <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                            <span>{t.shopperModeBadge}</span>
                            <span aria-hidden="true">·</span>
                            <span>{profile.city}</span>
                          </div>
                          <h1 className="text-lg font-bold text-slate-900 mt-1">
                            {(loginKind === 'first_time'
                              ? t.firstTimeWelcomeTitle
                              : t.returningWelcomeTitle
                            ).replace('{name}', profile.displayName)}
                          </h1>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleTabNavigation('activity')}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl whitespace-nowrap"
                        >
                          <ClipboardList className="w-4 h-4 text-teal-700" />
                          <span>{t.navMyActivity}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTabNavigation('messages')}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl whitespace-nowrap"
                        >
                          <MessageSquare className="w-4 h-4 text-teal-700" />
                          <span>{t.navMessages}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <PostJobForm
                    currentUser={user}
                    profile={profile}
                    defaultPhone={privateInfo?.phone || user?.phoneNumber || ''}
                    language={language}
                    t={t}
                    onRequirePhonePublish={(prefillPhone) =>
                      openAuthForTab(
                        t.verifyPhoneToPublish,
                        'post',
                        'shopper',
                        'phone',
                        prefillPhone
                      )
                    }
                    onRequireAuthForAi={() =>
                      openAuthForTab(t.signInForAiBtn, 'post', 'shopper', 'google')
                    }
                    onProfileAutoCreated={(newPub, newPriv) => {
                      setProfile(newPub);
                      setPrivateInfo(newPriv);
                      setOnboardingOpen(false);
                    }}
                    onGoToActivity={() => {
                      if (!user) {
                        openAuthForTab(t.signInReasonActivity, 'activity', 'shopper');
                      } else {
                        setActiveTab('activity');
                      }
                    }}
                    onGoToBoard={isShopperMode ? undefined : () => setActiveTab('board')}
                  />
                </div>
              )}

              {user && activeTab === 'activity' && (
                <ActivityView
                  uid={user.uid}
                  displayName={
                    profile?.displayName || user.displayName || user.email || 'Shopkeeper'
                  }
                  defaultPhone={privateInfo?.phone || user.phoneNumber || ''}
                  role={profile?.role || pendingRole}
                  myJobs={myJobs}
                  myApplications={myApplications}
                  incomingApplications={incomingApplications}
                  t={t}
                  onOpenChatForApplication={(app) =>
                    openChatThread({
                      jobId: app.jobId,
                      jobTitle: app.jobTitle,
                      employerId: app.employerId,
                      employerName: app.employerName,
                      workerId: app.workerId,
                      workerName: app.workerName,
                    })
                  }
                  onFindSimilarJobs={(app) => {
                    setSearchQuery('');
                    setCategoryFilter(app.jobCategory || 'all');
                    if (workerCoords) {
                      setNearbyActive(true);
                    }
                    setActiveTab('board');
                  }}
                  onGoToPost={() => setActiveTab('post')}
                  onGoToBoard={() => setActiveTab('board')}
                />
              )}

              {user && activeTab === 'messages' && (
                <ChatView
                  uid={user.uid}
                  displayName={
                    profile?.displayName || user.displayName || user.email || 'User'
                  }
                  threads={allThreads}
                  activeChatId={activeChatId}
                  myApplications={myApplications}
                  incomingApplications={incomingApplications}
                  myJobs={myJobs}
                  language={language}
                  t={t}
                  onSelectChat={setActiveChatId}
                />
              )}
            </>
          )}
        </main>
      )}

      {/* Mobile Bottom Navigation Bar (Role-separated; <= 15% mobile sticky cap) */}
      <nav
        aria-label="Mobile Navigation"
        className={`md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 grid h-14 ${
          user ? 'grid-cols-3' : 'grid-cols-4'
        }`}
      >
        {!isShopperMode && (
          <button
            type="button"
            onClick={() => handleTabNavigation('board')}
            className={`flex flex-col items-center justify-center min-h-[44px] ${
              activeTab === 'board' ? 'text-teal-700 font-semibold' : 'text-slate-600'
            }`}
          >
            <Briefcase className="w-5 h-5" />
            <span className="text-[10px] mt-0.5 truncate max-w-[72px]">{t.navWorkBoard}</span>
          </button>
        )}
        {!isWorkerMode && (
          <button
            type="button"
            onClick={() => handleTabNavigation('post')}
            className={`flex flex-col items-center justify-center min-h-[44px] ${
              activeTab === 'post' ? 'text-teal-700 font-semibold' : 'text-slate-600'
            }`}
          >
            <PlusCircle className="w-5 h-5" />
            <span className="text-[10px] mt-0.5 truncate max-w-[72px]">{t.navPostWork}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => handleTabNavigation('activity')}
          className={`flex flex-col items-center justify-center min-h-[44px] ${
            activeTab === 'activity' ? 'text-teal-700 font-semibold' : 'text-slate-600'
          }`}
        >
          <ClipboardList className="w-5 h-5" />
          <span className="text-[10px] mt-0.5 truncate max-w-[72px]">{t.navMyActivity}</span>
        </button>
        <button
          type="button"
          onClick={() => handleTabNavigation('messages')}
          className={`flex flex-col items-center justify-center min-h-[44px] ${
            activeTab === 'messages' ? 'text-teal-700 font-semibold' : 'text-slate-600'
          }`}
        >
          <MessageSquare className="w-5 h-5" />
          <span className="text-[10px] mt-0.5 truncate max-w-[72px]">{t.navMessages}</span>
        </button>
      </nav>

      {/* Job Details Modal */}
      <JobDetailsModal
        job={detailsJob}
        distanceKm={
          detailsJob
            ? filteredJobs.find((j) => j.id === detailsJob.id)?.distanceKm ?? null
            : null
        }
        currentUid={user?.uid || null}
        currentDisplayName={
          profile?.displayName || user?.displayName || user?.email || ''
        }
        language={language}
        application={
          detailsJob
            ? myApplications.find((a) => a.jobId === detailsJob.id)
            : undefined
        }
        isSaved={detailsJob ? savedJobIds.has(detailsJob.id) : false}
        autoRevealPhone={autoRevealDetailsPhone}
        t={t}
        onClose={() => {
          setDetailsJob(null);
          setAutoRevealDetailsPhone(false);
        }}
        onApply={(target) => setApplyTargetJob(target)}
        onAskSafety={(target) => {
          setHelperJobContext(target);
          setHelperOpen(true);
        }}
        onToggleSave={handleToggleSaveJob}
        onRequireAuth={(reason, action, target) => {
          setDetailsJob(null);
          openAuthForJobAction(reason, action, target);
        }}
        onCloseRecruitment={handleCloseRecruitment}
        onChat={(target) => {
          if (!user) return;
          openChatThread({
            jobId: target.id,
            jobTitle: target.title,
            employerId: target.employerId,
            employerName: target.employerName,
            workerId: user.uid,
            workerName:
              profile?.displayName || user.displayName || user.email || 'Worker',
          });
        }}
      />

      {/* Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        initialRole={pendingRole}
        defaultMethod={authDefaultMethod}
        prefillPhone={authPrefillPhone}
        reason={authReason}
        t={t}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthReason(null);
          setAuthDefaultMethod('google');
          setAuthPrefillPhone('');
          if (!user) {
            clearPendingJobDraftFlag();
            setPendingAction(null);
          }
        }}
        onSuccess={(chosenRole) => {
          setPendingRole(chosenRole);
          setAuthModalOpen(false);
          setAuthReason(null);
          setAuthDefaultMethod('google');
          setAuthPrefillPhone('');
          if (pendingAction?.type === 'post') {
            setPendingAction(null);
            setActiveTab('post');
          } else if (!pendingAction) {
            if (chosenRole === 'shopper') {
              setActiveTab('post');
            } else {
              setActiveTab('board');
            }
          }
        }}
      />

      {/* Profile Onboarding / Edit Modal */}
      {user && (
        <OnboardingModal
          isOpen={onboardingOpen}
          uid={user.uid}
          defaultEmail={user.email || ''}
          defaultDisplayName={user.displayName || ''}
          defaultPhone={user.phoneNumber || ''}
          defaultRole={pendingRole}
          existingProfile={profile}
          existingPrivate={privateInfo}
          language={language}
          t={t}
          isFirstTimeOrIncomplete={!profile || !hasValidSavedPhone}
          onClose={() => setOnboardingOpen(false)}
          onCancelRegistration={handleCancelRegistration}
          onSaved={(savedLang, savedRole) => {
            const wasIncomplete = !profile || !hasValidSavedPhone;
            handleLanguageChange(savedLang);
            setPendingRole(savedRole);
            setActiveTab(savedRole === 'shopper' ? 'post' : 'board');
            setOnboardingOpen(false);
            loadUserProfile(user.uid, wasIncomplete ? 'saved' : 'login');
          }}
        />
      )}

      {/* Worker Apply Modal */}
      {user && profile && (
        <ApplyModal
          job={applyTargetJob}
          workerId={user.uid}
          workerName={profile.displayName}
          defaultPhone={privateInfo?.phone || user.phoneNumber || ''}
          t={t}
          onClose={() => setApplyTargetJob(null)}
          onApplied={() => setApplyTargetJob(null)}
        />
      )}

      {/* Multilingual Helper & Safety Chatbot Drawer */}
      <HelperChatDrawer
        isOpen={helperOpen}
        isSignedIn={!!user}
        language={language}
        role={profile?.role || pendingRole}
        jobContext={helperJobContext}
        t={t}
        onClose={() => setHelperOpen(false)}
        onRequireAuth={() => {
          setHelperOpen(false);
          handleOpenAuth('worker', t.signInToConnect);
        }}
      />
    </div>
  );
}
