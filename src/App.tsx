import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Archive,
  Bookmark,
  Briefcase,
  CheckCircle2,
  ClipboardList,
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
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  UserCircle2,
  X,
} from 'lucide-react';
import { SUPPORT_EMAIL } from './config';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signOut,
} from './firebase';
import { LANGUAGES, TRANSLATIONS } from './i18n';
import {
  ArchivedJob,
  BlockedJob,
  BlockedUser,
  BLUEPRINT_LIMITS,
  ChatThread,
  EmployerRatingSummary,
  JobApplication,
  JobCategory,
  JobPosting,
  JobStatus,
  LanguageCode,
  ScheduleType,
  UserPrivateInfo,
  UserPublicProfile,
  UserRole,
  WageType,
  WorkRating,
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
import { AcceptedJobRatingMeta, ActivityView } from './components/ActivityView';
import { ChatView } from './components/ChatView';
import { NeverPayBanner } from './components/NeverPayBanner';
import { LegalDocsModal, LegalTab } from './components/LegalDocsModal';
import { ReportBlockModal, ReportTarget } from './components/ReportBlockModal';
import { RatingModal, RatingTarget } from './components/RatingModal';
import { OwnerModerationModal } from './components/OwnerModerationModal';
import { buildSampleTestJobs } from './data/sampleJobs';
import {
  geocodeAddressClient,
  lookupPincodeClient,
  placeDetailsClient,
  placesSearchClient,
  PlaceSuggestion,
  reverseGeocodeClient,
} from './services/aiClient';
import { isOwnerEmailVerified } from './services/ownerAdmin';
import {
  fetchEmployerRatingsBatch,
  fetchHiddenUserIds,
  unblockJobPost,
  unblockUserAccount,
} from './services/trustSafety';
import { formatLocalYyyyMmDd, formatWage, sanitizeText } from './utils/dates';
import { computeDistanceKm, getGeohashBounds } from './utils/geo';
import { saveFieldHistory } from './utils/inputHistory';
import { AutocompleteInput } from './components/AutocompleteInput';
import { useOnlineStatus, usePWAUpdate } from './hooks/usePWA';
import {
  OfflineBanner,
  PWAInstallButton,
  PWAUpdatePrompt,
} from './components/PWAPrompts';
import {
  cacheBrowsedJobsSnapshot,
  CachedOfflineJob,
  cacheLastViewedJob,
  readLastViewedJobs,
} from './services/offlineJobsCache';

const LOCAL_ARCHIVE_STORAGE_KEY = 'kaamsetu_local_archived_jobs_v1';

function readLocalArchivedJobs(): ArchivedJob[] {
  try {
    const raw = localStorage.getItem(LOCAL_ARCHIVE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ArchivedJob[]) : [];
  } catch {
    return [];
  }
}

function writeLocalArchivedJobs(items: ArchivedJob[]) {
  try {
    localStorage.setItem(LOCAL_ARCHIVE_STORAGE_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {
    // ignore storage quota errors
  }
}

type ActiveTab = 'board' | 'post' | 'activity' | 'messages';

type PendingGuestAction =
  | { type: 'apply'; job: JobPosting }
  | { type: 'chat'; job: JobPosting }
  | { type: 'call'; job: JobPosting }
  | { type: 'save'; job: JobPosting }
  | { type: 'report'; job: JobPosting }
  | { type: 'post' }
  | { type: 'activity' }
  | { type: 'messages' };

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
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
  const [firestoreArchivedJobs, setFirestoreArchivedJobs] = useState<ArchivedJob[]>([]);
  const [localArchivedJobs, setLocalArchivedJobs] = useState<ArchivedJob[]>(() =>
    readLocalArchivedJobs()
  );
  const [archiveDrawerOpen, setArchiveDrawerOpen] = useState(false);
  const [recentArchivedToast, setRecentArchivedToast] = useState<ArchivedJob | null>(null);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [blockedJobs, setBlockedJobs] = useState<BlockedJob[]>([]);
  const [hiddenUserIds, setHiddenUserIds] = useState<Set<string>>(new Set());
  const [employerRatings, setEmployerRatings] = useState<Record<string, EmployerRatingSummary>>({});
  const [ratingsByMe, setRatingsByMe] = useState<WorkRating[]>([]);
  const [ratingsForMe, setRatingsForMe] = useState<WorkRating[]>([]);
  const [acceptedJobMetaMap, setAcceptedJobMetaMap] = useState<Record<string, AcceptedJobRatingMeta>>({});
  const [legalOpen, setLegalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab>('privacy');
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [ratingTarget, setRatingTarget] = useState<RatingTarget | null>(null);
  const [ownerModOpen, setOwnerModOpen] = useState(false);
  const [trustToast, setTrustToast] = useState<string | null>(null);

  // Job board filters & AI helpers
  const [searchQuery, setSearchQuery] = useState('');
  const [scheduleFilter, setScheduleFilter] = useState<'all' | ScheduleType>('all');
  const [selectedWageTypes, setSelectedWageTypes] = useState<WageType[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<'all' | JobCategory>('all');
  const [savedOnlyFilter, setSavedOnlyFilter] = useState(false);
  const [useSamplePreview, setUseSamplePreview] = useState(false);
  const sampleJobs = useMemo(() => buildSampleTestJobs(), []);
  const [autoTranslate, setAutoTranslate] = useState(false);

  // Strict live GPS location state (browser memory only; required for both Work Board and Post Job)
  const [radiusKm, setRadiusKm] = useState<number>(30);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [workerCoords, setWorkerCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [queryCenter, setQueryCenter] = useState<{ lat: number; lng: number } | null>(null);
  const queryCenterRef = useRef<{ lat: number; lng: number } | null>(null);
  const [manualAreaLabel, setManualAreaLabel] = useState<string | null>(null);
  const [liveGpsCity, setLiveGpsCity] = useState<string | null>(null);
  const [liveGpsArea, setLiveGpsArea] = useState<string | null>(null);
  const [liveGpsPincode, setLiveGpsPincode] = useState<string | null>(null);
  const [gpsWatching, setGpsWatching] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<
    'idle' | 'locating' | 'active' | 'denied' | 'unavailable'
  >('idle');
  const [nearbyJobs, setNearbyJobs] = useState<JobPosting[]>([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [indexWarningUrl, setIndexWarningUrl] = useState<string | null>(null);
  const [showJobsWithoutLocation, setShowJobsWithoutLocation] = useState(false);
  const [locationAnchorMode, setLocationAnchorMode] = useState<'gps' | 'area' | null>(null);
  const locationAnchorModeRef = useRef<'gps' | 'area' | null>(null);
  const [changeAreaOpen, setChangeAreaOpen] = useState(false);
  const [areaSearchInput, setAreaSearchInput] = useState('');
  const [areaSuggestions, setAreaSuggestions] = useState<PlaceSuggestion[]>([]);
  const [areaSearching, setAreaSearching] = useState(false);
  const [areaSearchError, setAreaSearchError] = useState<string | null>(null);
  const workerPlacesSessionRef = useRef<string>('');
  const getWorkerPlacesSession = useCallback(() => {
    if (!workerPlacesSessionRef.current) {
      workerPlacesSessionRef.current =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `wk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    }
    return workerPlacesSessionRef.current;
  }, []);

  const isOnline = useOnlineStatus();
  const { needRefresh, updateApp, dismissUpdate } = usePWAUpdate();
  const [cachedOfflineJobs, setCachedOfflineJobs] = useState<CachedOfflineJob[]>([]);

  useEffect(() => {
    void readLastViewedJobs().then(setCachedOfflineJobs);
  }, [isOnline]);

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
        setFirestoreArchivedJobs([]);
        setBlockedUsers([]);
        setBlockedJobs([]);
        setRatingsByMe([]);
        setRatingsForMe([]);
        setAcceptedJobMetaMap({});
        setReportTarget(null);
        setRatingTarget(null);
        setOwnerModOpen(false);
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

  // Auto-enable live GPS if permission was already granted by this browser
  useEffect(() => {
    if (!authReady || typeof navigator === 'undefined') return;
    if ('permissions' in navigator && typeof navigator.permissions?.query === 'function') {
      navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((status) => {
          if (status.state === 'granted') {
            setGpsStatus('locating');
            setGpsWatching(true);
          } else if (status.state === 'denied') {
            setGpsStatus('denied');
            setGpsWatching(false);
          }
        })
        .catch(() => {
          // Ignore unsupported permissions query
        });
    }
  }, [authReady]);

  // Close job details modal if online and neither area coordinates nor legacy fallback is active
  useEffect(() => {
    if (isOnline && !workerCoords && !showJobsWithoutLocation && detailsJob) {
      setDetailsJob(null);
    }
  }, [isOnline, workerCoords, showJobsWithoutLocation, detailsJob]);

  useEffect(() => {
    if (!authReady || !uid) return;
    loadUserProfile(uid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, uid]);

  // Public open-jobs listener (works for both signed-out visitors and signed-in users)
  useEffect(() => {
    if (!authReady) return;

    const unsubOpenJobs = onSnapshot(
      query(collection(db, 'jobs'), where('status', '==', 'open'), limit(100)),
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

    const unsubArchivedJobs = onSnapshot(
      query(collection(db, 'users', uid, 'archivedJobs'), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as ArchivedJob)
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setFirestoreArchivedJobs(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/archivedJobs`)
    );

    const unsubBlockedUsers = onSnapshot(
      query(collection(db, 'users', uid, 'blockedUsers'), limit(50)),
      (snap) => {
        setBlockedUsers(snap.docs.map((d) => d.data() as BlockedUser));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/blockedUsers`)
    );

    const unsubBlockedJobs = onSnapshot(
      query(collection(db, 'users', uid, 'blockedJobs'), limit(50)),
      (snap) => {
        setBlockedJobs(snap.docs.map((d) => d.data() as BlockedJob));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/blockedJobs`)
    );

    const unsubRatingsForMe = onSnapshot(
      query(collection(db, 'ratings'), where('rateeId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WorkRating, 'id'>) }))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setRatingsForMe(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'ratings')
    );

    return () => {
      unsubMyJobs();
      unsubMyApps();
      unsubIncomingApps();
      unsubWorkerChats();
      unsubEmployerChats();
      unsubSavedJobs();
      unsubArchivedJobs();
      unsubBlockedUsers();
      unsubBlockedJobs();
      unsubRatingsForMe();
    };
  }, [authReady, uid]);

  // Fetch status and work dates of jobs for worker's accepted applications
  useEffect(() => {
    if (!authReady || !uid) return;
    const acceptedJobIds = Array.from(
      new Set(myApplications.filter((a) => a.status === 'accepted').map((a) => a.jobId))
    );
    if (acceptedJobIds.length === 0) {
      setAcceptedJobMetaMap({});
      return;
    }

    let cancelled = false;
    Promise.all(
      acceptedJobIds.map(async (jobId) => {
        try {
          const snap = await getDoc(doc(db, 'jobs', jobId));
          if (snap.exists()) {
            const data = snap.data() as {
              status?: JobStatus;
              workDate?: string;
              endDate?: string;
              numberOfDays?: number;
            };
            return [
              jobId,
              {
                status: data.status || 'open',
                workDate: data.workDate || '',
                endDate: data.endDate,
                numberOfDays: data.numberOfDays,
              } satisfies AcceptedJobRatingMeta,
            ] as const;
          }
        } catch {
          // Ignore individual read failures
        }
        return null;
      })
    ).then((entries) => {
      if (cancelled) return;
      const nextMap: Record<string, AcceptedJobRatingMeta> = {};
      for (const entry of entries) {
        if (entry) nextMap[entry[0]] = entry[1];
      }
      setAcceptedJobMetaMap(nextMap);
    });

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, myApplications]);

  // Deterministic getDoc lookups for ratings submitted by current user (avoids non-rateeId list queries)
  const loadRatingsByMe = useCallback(async () => {
    if (!authReady || !uid) {
      setRatingsByMe([]);
      return;
    }

    const ratingIds = new Set<string>();
    for (const app of myApplications) {
      if (app.status !== 'accepted') continue;
      if (acceptedJobMetaMap[app.jobId]?.status !== 'closed') continue;
      ratingIds.add(`${app.jobId}_${uid}_${app.employerId}`);
    }
    for (const job of myJobs) {
      if (job.status !== 'closed') continue;
      for (const app of incomingApplications) {
        if (app.jobId === job.id && app.status === 'accepted') {
          ratingIds.add(`${job.id}_${uid}_${app.workerId}`);
        }
      }
    }

    if (ratingIds.size === 0) {
      setRatingsByMe([]);
      return;
    }

    const docs = await Promise.all(
      Array.from(ratingIds).map(async (ratingId) => {
        try {
          const snap = await getDoc(doc(db, 'ratings', ratingId));
          if (snap.exists()) {
            return { id: snap.id, ...(snap.data() as Omit<WorkRating, 'id'>) };
          }
        } catch {
          // ignore missing rating doc
        }
        return null;
      })
    );
    setRatingsByMe(docs.filter((item): item is WorkRating => item !== null));
  }, [authReady, uid, myApplications, acceptedJobMetaMap, myJobs, incomingApplications]);

  useEffect(() => {
    void loadRatingsByMe();
  }, [loadRatingsByMe]);

  const refreshHiddenUsers = useCallback(async () => {
    const hiddenSet = await fetchHiddenUserIds();
    setHiddenUserIds(hiddenSet);
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void refreshHiddenUsers();
  }, [authReady, refreshHiddenUsers]);

  // Batch fetch employer ratings for visible open & nearby job listings
  const refreshEmployerRatings = useCallback(async () => {
    const employerIds = Array.from(
      new Set(
        [...openJobs, ...nearbyJobs]
          .filter((j) => !j.hidden && j.status !== 'hidden' && !hiddenUserIds.has(j.employerId))
          .map((j) => j.employerId)
          .filter(Boolean)
      )
    );
    if (employerIds.length === 0) {
      setEmployerRatings({});
      return;
    }
    const summaries = await fetchEmployerRatingsBatch(employerIds);
    setEmployerRatings(summaries);
  }, [openJobs, nearbyJobs, hiddenUserIds]);

  useEffect(() => {
    if (!authReady) return;
    void refreshEmployerRatings();
  }, [authReady, refreshEmployerRatings]);

  const applyLivePosition = useCallback((pos: GeolocationPosition) => {
    const nextLat = pos.coords.latitude;
    const nextLng = pos.coords.longitude;
    locationAnchorModeRef.current = 'gps';
    setLocationAnchorMode('gps');
    setChangeAreaOpen(false);
    setAreaSearchError(null);
    setWorkerCoords({ lat: nextLat, lng: nextLng });
    setGpsStatus('active');
    const prevCenter = queryCenterRef.current;
    if (
      !prevCenter ||
      computeDistanceKm(prevCenter.lat, prevCenter.lng, nextLat, nextLng) >= 0.5
    ) {
      const nextCenter = { lat: nextLat, lng: nextLng };
      queryCenterRef.current = nextCenter;
      setQueryCenter(nextCenter);
      reverseGeocodeClient(nextLat, nextLng)
        .then((geo) => {
          if (geo?.label) setManualAreaLabel(geo.label);
          if (geo?.city) setLiveGpsCity(geo.city);
          if (geo?.area) setLiveGpsArea(geo.area);
          if (geo?.pincode) setLiveGpsPincode(geo.pincode);
        })
        .catch(() => {
          // ignore label lookup failure
        });
    }
  }, []);

  const handleLiveGpsError = useCallback((err: GeolocationPositionError) => {
    setGpsWatching(false);
    if (err.code === err.PERMISSION_DENIED) {
      setGpsStatus('denied');
      if (locationAnchorModeRef.current !== 'area') {
        setWorkerCoords(null);
        queryCenterRef.current = null;
        setQueryCenter(null);
        setManualAreaLabel(null);
        setLiveGpsCity(null);
        setLiveGpsArea(null);
        setLiveGpsPincode(null);
        locationAnchorModeRef.current = null;
        setLocationAnchorMode(null);
      }
    } else {
      setGpsStatus('unavailable');
    }
  }, []);

  // Watch live GPS across the app whenever enabled (works signed-in or signed-out; never writes to Firestore)
  useEffect(() => {
    if (!authReady || !gpsWatching) return;
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsStatus('unavailable');
      setGpsWatching(false);
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      applyLivePosition,
      handleLiveGpsError,
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 12000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [authReady, gpsWatching, applyLivePosition, handleLiveGpsError]);

  // Parallel geohashQueryBounds queries strictly around live GPS coordinates
  useEffect(() => {
    if (!authReady || !workerCoords || !queryCenter) {
      setNearbyJobs([]);
      return;
    }

    let cancelled = false;
    setNearbyLoading(true);
    const effectiveRadiusKm = Math.max(5, Math.min(50, radiusKm));

    const runGeoQuery = async () => {
      try {
        const bounds = getGeohashBounds(queryCenter.lat, queryCenter.lng, effectiveRadiusKm);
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
  }, [authReady, workerCoords, queryCenter, radiusKm]);

  const handleStartLiveLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsStatus('unavailable');
      setGpsWatching(false);
      return;
    }
    setGpsStatus('locating');
    setGpsWatching(true);
    navigator.geolocation.getCurrentPosition(
      applyLivePosition,
      handleLiveGpsError,
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 12000 }
    );
  }, [applyLivePosition, handleLiveGpsError]);

  // Progressive autocomplete for "Set your area" / "Use another area / PIN" (browser memory only)
  useEffect(() => {
    const q = areaSearchInput.trim();
    if (q.length < 2 || (!changeAreaOpen && workerCoords !== null)) {
      setAreaSuggestions([]);
      setAreaSearching(false);
      return;
    }

    let cancelled = false;
    setAreaSearching(true);
    const timer = setTimeout(async () => {
      try {
        if (BLUEPRINT_LIMITS.PINCODE_PATTERN.test(q)) {
          const pinRes = await lookupPincodeClient(q);
          if (!cancelled) {
            setAreaSuggestions(pinRes.suggestions || []);
          }
        } else {
          const autoRes = await placesSearchClient({
            query: q,
            cityHint: liveGpsCity || profile?.city || '',
            sessionToken: getWorkerPlacesSession(),
            limit: 8,
          });
          if (!cancelled) {
            setAreaSuggestions(autoRes.suggestions || []);
          }
        }
      } catch {
        if (!cancelled) setAreaSuggestions([]);
      } finally {
        if (!cancelled) setAreaSearching(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [areaSearchInput, changeAreaOpen, workerCoords, liveGpsCity, profile?.city, getWorkerPlacesSession]);

  const handleSelectWorkerArea = useCallback(async (place: PlaceSuggestion) => {
    setAreaSearchError(null);
    let nextLat = place.lat;
    let nextLng = place.lng;
    let nextLabel =
      place.fullLabel ||
      [place.area, place.city, place.pincode].filter(Boolean).join(', ');

    if (place.placeId && (place.needsDetails || !nextLat || !nextLng)) {
      setAreaSearching(true);
      try {
        const details = await placeDetailsClient({
          placeId: place.placeId,
          sessionToken: getWorkerPlacesSession(),
          fallbackLabel: nextLabel,
          cityHint: place.city || liveGpsCity || profile?.city || '',
          stateHint: place.state || '',
          pincodeHint: place.pincode || '',
        });
        workerPlacesSessionRef.current = '';
        nextLat = details.place.lat;
        nextLng = details.place.lng;
        if (details.place.fullLabel) nextLabel = details.place.fullLabel;
      } catch {
        // fallback below if geocode needed
      } finally {
        setAreaSearching(false);
      }
    }

    if (!nextLat || !nextLng) {
      setAreaSearching(true);
      try {
        const geo = await geocodeAddressClient(nextLabel, liveGpsCity || profile?.city || '');
        nextLat = geo.lat;
        nextLng = geo.lng;
        if (geo.label) nextLabel = geo.label;
      } catch {
        setAreaSearchError(t.areaNotFoundErr);
        setAreaSearching(false);
        return;
      } finally {
        setAreaSearching(false);
      }
    }

    setGpsWatching(false);
    setGpsStatus('idle');
    locationAnchorModeRef.current = 'area';
    setLocationAnchorMode('area');
    setWorkerCoords({ lat: nextLat, lng: nextLng });
    queryCenterRef.current = { lat: nextLat, lng: nextLng };
    setQueryCenter({ lat: nextLat, lng: nextLng });
    setManualAreaLabel(nextLabel || `${nextLat.toFixed(3)}, ${nextLng.toFixed(3)}`);
    setAreaSearchInput('');
    setAreaSuggestions([]);
    setChangeAreaOpen(false);
  }, [t.areaNotFoundErr, liveGpsCity, profile?.city, getWorkerPlacesSession]);

  const handleSubmitWorkerAreaSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = areaSearchInput.trim();
    if (q.length < 2) return;
    setAreaSearchError(null);
    setAreaSearching(true);
    try {
      if (BLUEPRINT_LIMITS.PINCODE_PATTERN.test(q)) {
        const pinRes = await lookupPincodeClient(q);
        if (pinRes.suggestions.length > 0) {
          await handleSelectWorkerArea(pinRes.suggestions[0]);
          return;
        }
      }
      const auto = await placesSearchClient({
        query: q,
        cityHint: liveGpsCity || profile?.city || '',
        sessionToken: getWorkerPlacesSession(),
        limit: 5,
      });
      if (auto.suggestions.length > 0) {
        await handleSelectWorkerArea(auto.suggestions[0]);
        return;
      }
      const geo = await geocodeAddressClient(q, liveGpsCity || profile?.city || '');
      await handleSelectWorkerArea({
        id: `area_${Date.now()}`,
        primaryName: geo.area || geo.city || q,
        secondaryLabel: geo.label || 'India',
        fullLabel: geo.label || q,
        city: geo.city || '',
        area: geo.area || '',
        state: '',
        pincode: geo.pincode || '',
        lat: geo.lat,
        lng: geo.lng,
        source: geo.source || 'osm',
        isApproximate: geo.isApproximate,
      });
    } catch {
      setAreaSearchError(t.areaNotFoundErr);
    } finally {
      setAreaSearching(false);
    }
  };

  const handleSliderRadiusChange = (nextKm: number) => {
    const clamped = Math.max(5, Math.min(50, nextKm));
    setRadiusKm(clamped);
    if (!workerCoords && !showJobsWithoutLocation) {
      handleStartLiveLocation();
    }
  };

  const blockedUserIds = useMemo(
    () => new Set(blockedUsers.map((b) => b.blockedUid)),
    [blockedUsers]
  );

  const blockedJobIds = useMemo(
    () => new Set(blockedJobs.map((b) => b.jobId)),
    [blockedJobs]
  );

  const allThreads = useMemo(() => {
    const map = new Map<string, ChatThread>();
    for (const c of [...workerChats, ...employerChats]) {
      const partnerId = uid && c.employerId === uid ? c.workerId : c.employerId;
      if (blockedUserIds.has(partnerId)) continue;
      map.set(c.id, c);
    }
    return Array.from(map.values()).sort(
      (a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt)
    );
  }, [workerChats, employerChats, uid, blockedUserIds]);

  const archivedJobs = useMemo(() => {
    const map = new Map<string, ArchivedJob>();
    for (const item of firestoreArchivedJobs) map.set(item.jobId, item);
    for (const item of localArchivedJobs) map.set(item.jobId, item);
    return Array.from(map.values()).sort(
      (a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)
    );
  }, [firestoreArchivedJobs, localArchivedJobs]);

  const archivedJobIds = useMemo(
    () => new Set(archivedJobs.map((j) => j.jobId)),
    [archivedJobs]
  );

  const filteredJobs = useMemo<JobWithDistance[]>(() => {
    if (!workerCoords && !showJobsWithoutLocation) {
      return [];
    }

    const effectiveRadiusKm = Math.max(5, Math.min(50, radiusKm));
    const q = searchQuery.trim().toLowerCase();

    let pool: JobPosting[];
    if (useSamplePreview) {
      pool = sampleJobs;
    } else {
      // Merge geohash query results + live openJobs stream, then enforce radius (plus optional legacy jobs without location)
      const deduped = new Map<string, JobPosting>();
      for (const j of nearbyJobs) deduped.set(j.id, j);
      for (const j of openJobs) deduped.set(j.id, j);
      pool = Array.from(deduped.values());
    }

    const results: JobWithDistance[] = [];
    for (const job of pool) {
      if (job.hidden || job.status === 'hidden') continue;
      if (hiddenUserIds.has(job.employerId)) continue;
      if (archivedJobIds.has(job.id)) continue;
      if (blockedJobIds.has(job.id)) continue;
      if (blockedUserIds.has(job.employerId)) continue;
      if (savedOnlyFilter && user && !savedJobIds.has(job.id)) continue;
      if (scheduleFilter !== 'all' && job.scheduleType !== scheduleFilter) continue;
      if (selectedWageTypes.length > 0 && !selectedWageTypes.includes(job.wageType)) continue;
      if (categoryFilter !== 'all' && job.category !== categoryFilter) continue;
      if (q) {
        const hay = `${job.title} ${job.description} ${job.shopName} ${job.city} ${job.area} ${job.locationLabel || ''} ${job.pincode || ''}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }

      const hasCoords = typeof job.lat === 'number' && typeof job.lng === 'number';
      if (!hasCoords) {
        if (showJobsWithoutLocation) {
          results.push({ ...job, distanceKm: null });
        }
        continue;
      }

      if (!workerCoords) {
        continue;
      }

      const distanceKm = computeDistanceKm(
        workerCoords.lat,
        workerCoords.lng,
        job.lat as number,
        job.lng as number
      );
      if (distanceKm > effectiveRadiusKm) {
        continue;
      }

      results.push({ ...job, distanceKm });
    }

    results.sort((a, b) => {
      if (a.distanceKm !== null && b.distanceKm !== null) {
        return a.distanceKm - b.distanceKm;
      }
      if (a.distanceKm !== null) return -1;
      if (b.distanceKm !== null) return 1;
      return toMillis(b.createdAt) - toMillis(a.createdAt);
    });

    return results;
  }, [
    workerCoords,
    showJobsWithoutLocation,
    useSamplePreview,
    sampleJobs,
    openJobs,
    nearbyJobs,
    radiusKm,
    searchQuery,
    scheduleFilter,
    selectedWageTypes,
    categoryFilter,
    savedOnlyFilter,
    user,
    savedJobIds,
    archivedJobIds,
    blockedJobIds,
    blockedUserIds,
    hiddenUserIds,
  ]);

  useEffect(() => {
    if (isOnline && filteredJobs.length > 0) {
      void cacheBrowsedJobsSnapshot(filteredJobs).then(setCachedOfflineJobs);
    }
  }, [isOnline, filteredJobs]);

  const handleOpenJobDetails = useCallback((target: JobPosting, revealPhone = false) => {
    setAutoRevealDetailsPhone(revealPhone);
    setDetailsJob(target);
    void cacheLastViewedJob(target).then(setCachedOfflineJobs);
  }, []);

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
          isLocked: false,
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

  const handleArchiveJob = async (target: JobPosting) => {
    const validCategories: JobCategory[] = [
      'shop_helper',
      'loading',
      'delivery',
      'cleaning',
      'festival_staff',
      'sales',
      'packaging',
      'kitchen',
      'security',
      'other',
    ];
    const validWages: WageType[] = ['daily', 'hourly', 'monthly', 'festival'];
    const cleanCity = sanitizeText(target.city, BLUEPRINT_LIMITS.CITY_MAX) || 'India';
    const cleanArea = sanitizeText(target.area, BLUEPRINT_LIMITS.AREA_MAX) || cleanCity;
    const cleanLabel = target.locationLabel
      ? sanitizeText(target.locationLabel, BLUEPRINT_LIMITS.LOCATION_LABEL_MAX)
      : '';
    const item: ArchivedJob = {
      jobId: target.id,
      title: sanitizeText(target.title, BLUEPRINT_LIMITS.JOB_TITLE_MAX) || 'Work',
      shopName: sanitizeText(target.shopName, BLUEPRINT_LIMITS.SHOP_NAME_MAX) || 'Shop',
      category: validCategories.includes(target.category) ? target.category : 'other',
      wageAmount: Math.max(1, Math.min(BLUEPRINT_LIMITS.WAGE_MAX, Number(target.wageAmount) || 500)),
      wageType: validWages.includes(target.wageType) ? target.wageType : 'daily',
      workDate: BLUEPRINT_LIMITS.DATE_PATTERN.test(target.workDate)
        ? target.workDate
        : formatLocalYyyyMmDd(0),
      city: cleanCity,
      area: cleanArea,
      ...(cleanLabel ? { locationLabel: cleanLabel } : {}),
      createdAt: Date.now(),
    };

    setRecentArchivedToast(item);

    if (uid && !target.id.startsWith('sample_')) {
      if (firestoreArchivedJobs.some((a) => a.jobId === target.id)) return;
      const archRef = doc(db, 'users', uid, 'archivedJobs', target.id);
      const archPath = `users/${uid}/archivedJobs/${target.id}`;
      try {
        await setDoc(archRef, {
          ...item,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, archPath);
      }
      return;
    }

    setLocalArchivedJobs((prev) => {
      const next = [item, ...prev.filter((a) => a.jobId !== item.jobId)];
      writeLocalArchivedJobs(next);
      return next;
    });
  };

  const handleRestoreArchivedJob = async (jobId: string) => {
    setRecentArchivedToast((prev) => (prev?.jobId === jobId ? null : prev));

    setLocalArchivedJobs((prev) => {
      const next = prev.filter((a) => a.jobId !== jobId);
      writeLocalArchivedJobs(next);
      return next;
    });

    if (uid && firestoreArchivedJobs.some((a) => a.jobId === jobId)) {
      const archRef = doc(db, 'users', uid, 'archivedJobs', jobId);
      const archPath = `users/${uid}/archivedJobs/${jobId}`;
      try {
        await deleteDoc(archRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, archPath);
      }
    }
  };

  const handleClearArchivedJobs = async () => {
    setRecentArchivedToast(null);
    setLocalArchivedJobs([]);
    writeLocalArchivedJobs([]);

    if (uid && firestoreArchivedJobs.length > 0) {
      const items = [...firestoreArchivedJobs];
      await Promise.all(
        items.map(async (item) => {
          try {
            await deleteDoc(doc(db, 'users', uid, 'archivedJobs', item.jobId));
          } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, `users/${uid}/archivedJobs/${item.jobId}`);
          }
        })
      );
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
      handleOpenJobDetails(job, true);
    } else if (action.type === 'save') {
      if (!savedJobIds.has(job.id)) {
        handleToggleSaveJob(job);
      }
    } else if (action.type === 'report') {
      setReportTarget({
        targetType: 'job',
        targetId: job.id,
        targetJobId: job.id,
        jobTitle: job.title,
        shopName: job.shopName,
        reportedUserId: job.employerId,
        reportedUserName: job.employerName,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, profile, onboardingOpen, pendingAction]);

  const handleReportJob = useCallback(
    (target: JobPosting) => {
      if (!user) {
        openAuthForJobAction(t.signInReasonReport, 'report', target);
        return;
      }
      setReportTarget({
        targetType: 'job',
        targetId: target.id,
        targetJobId: target.id,
        jobTitle: target.title,
        shopName: target.shopName,
        reportedUserId: target.employerId,
        reportedUserName: target.employerName,
      });
    },
    [user, t.signInReasonReport]
  );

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

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <PWAInstallButton t={t} />
            {user && (
              <>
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
                {isOwnerEmailVerified(user.email, user.emailVerified) && (
                  <button
                    type="button"
                    onClick={() => setOwnerModOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-50 hover:bg-red-100 border border-red-200 font-semibold text-red-800 whitespace-nowrap"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.ownerReviewBtn}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t.signOut}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {!isOnline && <OfflineBanner t={t} />}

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
                  <NeverPayBanner
                    t={t}
                    onOpenSafetyRules={() => {
                      setLegalTab('terms');
                      setLegalOpen(true);
                    }}
                  />
                  {trustToast && (
                    <div className="bg-slate-900 text-white rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                      <span className="font-medium">{trustToast}</span>
                      <button
                        type="button"
                        onClick={() => setTrustToast(null)}
                        aria-label={t.closeBtn}
                        className="min-h-[32px] min-w-[32px] flex items-center justify-center text-slate-300 hover:text-white rounded-lg"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                  {/* Near Me Location Bar (GPS or Browser-Memory Area Search) */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                          <MapPin className="w-4 h-4 text-teal-700" />
                          <span>{t.nearMeTitle}</span>
                        </span>

                        {workerCoords && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-100 text-teal-900 text-xs font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {locationAnchorMode === 'area'
                                ? `${t.manualAreaActiveBadge}${manualAreaLabel ? `: ${manualAreaLabel}` : ''}`
                                : t.liveLocationActiveBadge}
                            </span>
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={handleStartLiveLocation}
                          className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap ${
                            workerCoords && locationAnchorMode === 'gps'
                              ? 'bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100'
                              : 'bg-teal-700 text-white hover:bg-teal-800'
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
                              : workerCoords && locationAnchorMode === 'gps'
                                ? t.recenterGpsBtn
                                : t.useLiveLocationBtn}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setChangeAreaOpen((prev) => !prev);
                            setAreaSearchError(null);
                          }}
                          className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                            changeAreaOpen
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <Search className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.useAnotherAreaBtn}</span>
                        </button>

                        {/* Clean Line & Circle Radius Range Slider (5 km - 50 km max) */}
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
                            {t.withinRadiusLabel.replace('{km}', String(radiusKm))}
                          </span>
                          <span className="hidden sm:inline text-[11px] text-slate-500 whitespace-nowrap">
                            ({t.withinMaxKmHint})
                          </span>
                        </div>
                      </div>

                      {/* List / Map View Toggle */}
                      {workerCoords && (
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
                      )}
                    </div>

                    {changeAreaOpen && (
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                        <form
                          onSubmit={handleSubmitWorkerAreaSearch}
                          className="flex flex-col sm:flex-row gap-2"
                        >
                          <div className="relative flex-1">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={areaSearchInput}
                              onChange={(e) => {
                                setAreaSearchInput(e.target.value);
                                setAreaSearchError(null);
                              }}
                              placeholder={t.searchAreaInputPlaceholder}
                              className="w-full pl-9 pr-8 py-2.5 text-xs sm:text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
                            />
                            {areaSearching && (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-700 absolute right-3 top-1/2 -translate-y-1/2" />
                            )}
                          </div>
                          <button
                            type="submit"
                            disabled={areaSearching || areaSearchInput.trim().length < 2}
                            className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
                          >
                            {t.findOnMapBtn}
                          </button>
                        </form>

                        {areaSuggestions.length > 0 && (
                          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 max-h-56 overflow-y-auto">
                            {areaSuggestions.map((place) => (
                              <button
                                key={place.id}
                                type="button"
                                onClick={() => handleSelectWorkerArea(place)}
                                className="w-full text-left px-3.5 py-2.5 hover:bg-teal-50 flex items-start gap-2.5 transition-colors"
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
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {(place.isApproximate || place.source === 'gemini') && (
                                    <span className="text-[10px] font-semibold text-amber-900 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded">
                                      {t.approximateBadge}
                                    </span>
                                  )}
                                  {place.pincode && (
                                    <span className="text-[10px] font-mono-num font-semibold text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded">
                                      {place.pincode}
                                    </span>
                                  )}
                                </div>
                              </button>
                            ))}
                          </div>
                        )}

                        {areaSearchError && (
                          <p className="text-xs font-medium text-red-700">{areaSearchError}</p>
                        )}
                      </div>
                    )}

                    {workerCoords && (
                      <p className="text-xs text-teal-800 font-medium flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                        <span>
                          {t.locationStrictNote
                            .replace('{km}', String(radiusKm))
                            .replace(
                              '{area}',
                              manualAreaLabel ||
                                liveGpsCity ||
                                `${workerCoords.lat.toFixed(3)}, ${workerCoords.lng.toFixed(3)}`
                            )}
                        </span>
                      </p>
                    )}

                    {indexWarningUrl && workerCoords && !useSamplePreview && (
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

                  {!workerCoords && !showJobsWithoutLocation ? (
                    !isOnline ? (
                      <div className="space-y-4">
                        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
                          <h2 className="text-lg font-bold text-slate-900">
                            {t.offlineLastViewedTitle}
                          </h2>
                          <p className="text-xs sm:text-sm text-slate-600">
                            {t.offlineLastViewedSub}
                          </p>
                        </div>
                        {cachedOfflineJobs.length === 0 ? (
                          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-600">
                            {t.offlineNoCachedJobs}
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {cachedOfflineJobs.map((cached) => {
                              const asJob: JobPosting = {
                                ...cached,
                                contactPhone: '',
                                createdAt: cached.viewedAt,
                                updatedAt: cached.viewedAt,
                              };
                              return (
                                <JobCard
                                  key={cached.id}
                                  job={asJob}
                                  distanceKm={null}
                                  employerRating={employerRatings[asJob.employerId]}
                                  currentUid={user?.uid || null}
                                  language={language}
                                  autoTranslate={false}
                                  application={myApplications.find((a) => a.jobId === cached.id)}
                                  isSaved={savedJobIds.has(cached.id)}
                                  t={t}
                                  onApply={(target) => {
                                    if (!user) {
                                      openAuthForJobAction(t.signInReasonApply, 'apply', target);
                                    } else {
                                      setApplyTargetJob(target);
                                    }
                                  }}
                                  onToggleSave={handleToggleSaveJob}
                                  onViewDetails={(target) => handleOpenJobDetails(target, false)}
                                  onRequireAuth={(reason, action, target) =>
                                    openAuthForJobAction(reason, action, target)
                                  }
                                  onCloseRecruitment={handleCloseRecruitment}
                                  onArchive={handleArchiveJob}
                                  onReport={handleReportJob}
                                  onChat={() => {}}
                                />
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 text-center max-w-2xl mx-auto space-y-5">
                        <div className="w-14 h-14 rounded-full bg-teal-50 border border-teal-200 flex items-center justify-center mx-auto">
                          <MapPin className="w-7 h-7 text-teal-700" />
                        </div>
                        <div className="space-y-1.5">
                          <h2 className="text-xl font-bold text-slate-900">
                            {t.setYourAreaTitle}
                          </h2>
                          <p className="text-sm text-slate-600 max-w-lg mx-auto">
                            {t.setYourAreaSub}
                          </p>
                        </div>

                        {(gpsStatus === 'denied' || gpsStatus === 'unavailable') && (
                          <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-start gap-2 text-left max-w-lg mx-auto">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                            <span>
                              {gpsStatus === 'denied'
                                ? t.gpsDeniedStrictMsg
                                : t.gpsUnavailableStrictMsg}
                            </span>
                          </div>
                        )}

                        <div className="max-w-lg mx-auto space-y-3 text-left">
                          <div className="flex justify-center">
                            <button
                              type="button"
                              disabled={gpsStatus === 'locating'}
                              onClick={handleStartLiveLocation}
                              className="min-h-[48px] w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-xl transition-colors"
                            >
                              {gpsStatus === 'locating' ? (
                                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                              ) : (
                                <LocateFixed className="w-4 h-4 shrink-0" />
                              )}
                              <span>
                                {gpsStatus === 'locating'
                                  ? t.locatingBtn
                                  : gpsStatus === 'denied' || gpsStatus === 'unavailable'
                                    ? t.retryLiveLocationBtn
                                    : t.useLiveLocationBtn}
                              </span>
                            </button>
                          </div>

                          <form
                            onSubmit={handleSubmitWorkerAreaSearch}
                            className="flex flex-col sm:flex-row gap-2 pt-1"
                          >
                            <div className="relative flex-1">
                              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                value={areaSearchInput}
                                onChange={(e) => {
                                  setAreaSearchInput(e.target.value);
                                  setAreaSearchError(null);
                                }}
                                placeholder={t.searchAreaInputPlaceholder}
                                className="w-full pl-9 pr-8 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white"
                              />
                              {areaSearching && (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-700 absolute right-3 top-1/2 -translate-y-1/2" />
                              )}
                            </div>
                            <button
                              type="submit"
                              disabled={areaSearching || areaSearchInput.trim().length < 2}
                              className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
                            >
                              {t.findOnMapBtn}
                            </button>
                          </form>

                          {areaSuggestions.length > 0 && (
                            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 max-h-60 overflow-y-auto shadow-sm">
                              {areaSuggestions.map((place) => (
                                <button
                                  key={place.id}
                                  type="button"
                                  onClick={() => handleSelectWorkerArea(place)}
                                  className="w-full text-left px-3.5 py-2.5 hover:bg-teal-50 flex items-start gap-2.5 transition-colors"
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
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {(place.isApproximate || place.source === 'gemini') && (
                                      <span className="text-[10px] font-semibold text-amber-900 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded">
                                        {t.approximateBadge}
                                      </span>
                                    )}
                                    {place.pincode && (
                                      <span className="text-[10px] font-mono-num font-semibold text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded">
                                        {place.pincode}
                                      </span>
                                    )}
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}

                          {areaSearchError && (
                            <p className="text-xs font-medium text-red-700">{areaSearchError}</p>
                          )}

                          <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer min-h-[40px]">
                              <input
                                type="checkbox"
                                checked={showJobsWithoutLocation}
                                onChange={(e) => setShowJobsWithoutLocation(e.target.checked)}
                                className="w-4 h-4 accent-teal-700 rounded"
                              />
                              <span>{t.showJobsWithoutLocationToggle}</span>
                            </label>
                            <span className="text-[11px] text-slate-500">
                              {t.showJobsWithoutLocationHint}
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  ) : (
                    <>
                      {!workerCoords && showJobsWithoutLocation && (
                        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
                          <span className="font-medium">
                            {t.showJobsWithoutLocationToggle}: {t.showJobsWithoutLocationHint}
                          </span>
                          <button
                            type="button"
                            onClick={() => setChangeAreaOpen(true)}
                            className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            <span>{t.setYourAreaTitle}</span>
                          </button>
                        </div>
                      )}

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
                          <div className="flex flex-wrap items-center gap-4">
                            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer min-h-[36px]">
                              <input
                                type="checkbox"
                                checked={autoTranslate}
                                onChange={(e) => setAutoTranslate(e.target.checked)}
                                className="w-4 h-4 accent-teal-700 rounded"
                              />
                              <span>{t.aiAutoTranslateToggle}</span>
                            </label>

                            <label
                              title={t.showJobsWithoutLocationHint}
                              className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer min-h-[36px]"
                            >
                              <input
                                type="checkbox"
                                checked={showJobsWithoutLocation}
                                onChange={(e) => setShowJobsWithoutLocation(e.target.checked)}
                                className="w-4 h-4 accent-teal-700 rounded"
                              />
                              <span>{t.showJobsWithoutLocationToggle}</span>
                            </label>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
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
                              onClick={() => setArchiveDrawerOpen((prev) => !prev)}
                              aria-pressed={archiveDrawerOpen}
                              className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                                archiveDrawerOpen
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              <Archive className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {t.archivedJobsBtn} ({archivedJobs.length})
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {recentArchivedToast && (
                        <div className="bg-slate-900 text-white rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                          <span className="font-medium">
                            {t.jobArchivedToast.replace('{title}', recentArchivedToast.title)}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleRestoreArchivedJob(recentArchivedToast.jobId)}
                              className="min-h-[32px] inline-flex items-center gap-1 px-3 py-1 font-semibold bg-teal-400 text-slate-900 hover:bg-teal-300 rounded-lg"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>{t.undoBtn}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setRecentArchivedToast(null)}
                              aria-label={t.closeBtn}
                              className="min-h-[32px] min-w-[32px] flex items-center justify-center text-slate-300 hover:text-white rounded-lg"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}

                      {archiveDrawerOpen && (
                        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <Archive className="w-4 h-4 text-slate-700 shrink-0" />
                              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                {t.archivedJobsTitle} ({archivedJobs.length})
                              </h2>
                            </div>
                            <div className="flex items-center gap-2">
                              {archivedJobs.length > 0 && (
                                <button
                                  type="button"
                                  onClick={handleClearArchivedJobs}
                                  className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>{t.clearArchiveBtn}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setArchiveDrawerOpen(false)}
                                aria-label={t.closeBtn}
                                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-500 hover:bg-slate-100 rounded-lg"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {archivedJobs.length === 0 ? (
                            <p className="text-xs text-slate-600 py-2">{t.archivedJobsEmpty}</p>
                          ) : (
                            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                              {archivedJobs.map((item) => (
                                <div
                                  key={item.jobId}
                                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                >
                                  <div className="min-w-0">
                                    <div className="text-sm font-bold text-slate-900 truncate">
                                      {item.title}
                                    </div>
                                    <div className="text-xs text-slate-600">
                                      {item.shopName} ·{' '}
                                      <span className="font-mono-num font-semibold text-slate-800">
                                        {formatWage(item.wageAmount)} {t.wageTypes[item.wageType]}
                                      </span>{' '}
                                      · {item.locationLabel || `${item.area}, ${item.city}`}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleRestoreArchivedJob(item.jobId)}
                                    className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg whitespace-nowrap shrink-0"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                                    <span>{t.restoreJobBtn}</span>
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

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
                      {nearbyLoading && !useSamplePreview ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                          {[1, 2, 3].map((idx) => (
                            <div
                              key={idx}
                              className="h-56 bg-white border border-slate-200 rounded-2xl animate-pulse"
                            />
                          ))}
                        </div>
                      ) : filteredJobs.length === 0 ? (
                        !isOnline && cachedOfflineJobs.length > 0 ? (
                          <div className="space-y-4">
                            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1">
                              <h2 className="text-base font-bold text-slate-900">
                                {t.offlineLastViewedTitle}
                              </h2>
                              <p className="text-xs text-slate-600">{t.offlineLastViewedSub}</p>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                              {cachedOfflineJobs.map((cached) => {
                                const asJob: JobPosting = {
                                  ...cached,
                                  contactPhone: '',
                                  createdAt: cached.viewedAt,
                                  updatedAt: cached.viewedAt,
                                };
                                const dist =
                                  workerCoords &&
                                  typeof cached.lat === 'number' &&
                                  typeof cached.lng === 'number'
                                    ? computeDistanceKm(
                                        workerCoords.lat,
                                        workerCoords.lng,
                                        cached.lat,
                                        cached.lng
                                      )
                                    : null;
                                return (
                                  <JobCard
                                    key={cached.id}
                                    job={asJob}
                                    distanceKm={dist}
                                    employerRating={employerRatings[asJob.employerId]}
                                    currentUid={user?.uid || null}
                                    language={language}
                                    autoTranslate={false}
                                    application={myApplications.find((a) => a.jobId === cached.id)}
                                    isSaved={savedJobIds.has(cached.id)}
                                    t={t}
                                    onApply={(target) => {
                                      if (!user) {
                                        openAuthForJobAction(t.signInReasonApply, 'apply', target);
                                      } else {
                                        setApplyTargetJob(target);
                                      }
                                    }}
                                    onToggleSave={handleToggleSaveJob}
                                    onViewDetails={(target) => handleOpenJobDetails(target, false)}
                                    onRequireAuth={(reason, action, target) =>
                                      openAuthForJobAction(reason, action, target)
                                    }
                                    onCloseRecruitment={handleCloseRecruitment}
                                    onArchive={handleArchiveJob}
                                    onReport={handleReportJob}
                                    onChat={() => {}}
                                  />
                                );
                              })}
                            </div>
                          </div>
                        ) : (
                        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-xl mx-auto">
                          <MapPin className="w-8 h-8 text-slate-400 mx-auto mb-3" />
                          <h2 className="text-lg font-bold text-slate-900">
                            {workerCoords
                              ? t.noWorkWithinRadius.replace('{radius}', String(radiusKm))
                              : t.noJobsFound}
                          </h2>
                          <p className="text-sm text-slate-600 mt-1">{t.noJobsSub}</p>
                          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                            {workerCoords && radiusKm < 50 && (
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
                            {!workerCoords && (
                              <button
                                type="button"
                                onClick={() => setChangeAreaOpen(true)}
                                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
                              >
                                <MapPin className="w-4 h-4" />
                                <span>{t.setYourAreaTitle}</span>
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
                          radiusKm={Math.min(50, radiusKm)}
                          currentUid={user?.uid || null}
                          language={language}
                          autoTranslate={autoTranslate}
                          myApplications={myApplications}
                          savedJobIds={savedJobIds}
                          employerRatings={employerRatings}
                          t={t}
                          onApply={(target) => {
                            if (!user) {
                              openAuthForJobAction(t.signInReasonApply, 'apply', target);
                            } else {
                              setApplyTargetJob(target);
                            }
                          }}
                          onToggleSave={handleToggleSaveJob}
                          onViewDetails={(target) => handleOpenJobDetails(target, false)}
                          onRequireAuth={(reason, action, target) =>
                            openAuthForJobAction(reason, action, target)
                          }
                          onCloseRecruitment={handleCloseRecruitment}
                          onArchive={handleArchiveJob}
                          onReport={handleReportJob}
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
                                employerRating={employerRatings[job.employerId]}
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
                                onToggleSave={handleToggleSaveJob}
                                onViewDetails={(target) => handleOpenJobDetails(target, false)}
                                onRequireAuth={(reason, action, target) =>
                                  openAuthForJobAction(reason, action, target)
                                }
                                onCloseRecruitment={handleCloseRecruitment}
                                onArchive={handleArchiveJob}
                                onReport={handleReportJob}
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
                    </>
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
                            <span>{liveGpsCity || profile.city}</span>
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
                    savedCityHint={profile?.city || ''}
                    language={language}
                    t={t}
                    liveGpsCoords={workerCoords}
                    liveGpsStatus={gpsStatus}
                    liveGpsCity={liveGpsCity}
                    liveGpsArea={liveGpsArea}
                    liveGpsPincode={liveGpsPincode}
                    liveGpsLabel={manualAreaLabel}
                    onRequestLiveLocation={handleStartLiveLocation}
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
                    onOpenLegal={(tab) => {
                      setLegalTab(tab);
                      setLegalOpen(true);
                    }}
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
                  archivedJobs={archivedJobs}
                  acceptedJobMetaMap={acceptedJobMetaMap}
                  ratingsByMe={ratingsByMe}
                  ratingsForMe={ratingsForMe}
                  blockedUsers={blockedUsers}
                  blockedJobs={blockedJobs}
                  t={t}
                  liveGpsCoords={workerCoords}
                  liveGpsCity={liveGpsCity}
                  liveGpsArea={liveGpsArea}
                  liveGpsLabel={manualAreaLabel}
                  onRequestLiveLocation={handleStartLiveLocation}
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
                    setActiveTab('board');
                  }}
                  onRateParticipant={(target) => setRatingTarget(target)}
                  onReportUser={(target) => setReportTarget(target)}
                  onUnblockUser={(blockedUid) => void unblockUserAccount(user.uid, blockedUid)}
                  onUnblockJob={(jobId) => void unblockJobPost(user.uid, jobId)}
                  onRestoreArchivedJob={handleRestoreArchivedJob}
                  onClearArchivedJobs={handleClearArchivedJobs}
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
                  onReportUser={(info) =>
                    setReportTarget({
                      targetType: 'user',
                      targetId: info.userId,
                      targetJobId: info.jobId,
                      jobTitle: info.jobTitle,
                      reportedUserId: info.userId,
                      reportedUserName: info.userName,
                    })
                  }
                />
              )}
            </>
          )}

          {/* Legal & DPDP Privacy Footer */}
          <footer className="mt-12 pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
            <span>{t.brand} · {t.grievanceNote.replace('{email}', SUPPORT_EMAIL)}</span>
            <div className="flex flex-wrap items-center gap-4 font-semibold text-slate-700">
              <button
                type="button"
                onClick={() => {
                  setLegalTab('privacy');
                  setLegalOpen(true);
                }}
                className="min-h-[36px] hover:text-teal-700 underline underline-offset-2"
              >
                {t.privacyPolicyLink}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLegalTab('terms');
                  setLegalOpen(true);
                }}
                className="min-h-[36px] hover:text-teal-700 underline underline-offset-2"
              >
                {t.termsOfUseLink}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLegalTab('terms');
                  setLegalOpen(true);
                }}
                className="min-h-[36px] hover:text-teal-700 underline underline-offset-2"
              >
                {t.safetyRulesBtn}
              </button>
            </div>
          </footer>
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
        employerRating={detailsJob ? employerRatings[detailsJob.employerId] : null}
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
        onToggleSave={handleToggleSaveJob}
        onRequireAuth={(reason, action, target) => {
          setDetailsJob(null);
          openAuthForJobAction(reason, action, target);
        }}
        onCloseRecruitment={handleCloseRecruitment}
        onArchive={handleArchiveJob}
        onReport={(target) => {
          setDetailsJob(null);
          handleReportJob(target);
        }}
        onOpenSafetyRules={() => {
          setLegalTab('terms');
          setLegalOpen(true);
        }}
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
        onOpenLegal={(tab) => {
          setLegalTab(tab);
          setLegalOpen(true);
        }}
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
          onOpenLegal={(tab) => {
            setLegalTab(tab);
            setLegalOpen(true);
          }}
          onSignOut={handleSignOut}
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
          onOpenSafetyRules={() => {
            setLegalTab('terms');
            setLegalOpen(true);
          }}
          onClose={() => setApplyTargetJob(null)}
          onApplied={() => setApplyTargetJob(null)}
        />
      )}

      {/* Privacy Policy & Terms Modal */}
      <LegalDocsModal
        isOpen={legalOpen}
        activeTab={legalTab}
        t={t}
        onChangeTab={setLegalTab}
        onClose={() => setLegalOpen(false)}
      />

      {/* Report / Block Modal */}
      <ReportBlockModal
        isOpen={!!reportTarget}
        uid={user?.uid || null}
        target={reportTarget}
        t={t}
        onClose={() => setReportTarget(null)}
        onCompleted={(msg) => setTrustToast(msg)}
      />

      {/* Post-Job Rating Modal */}
      {user && (
        <RatingModal
          isOpen={!!ratingTarget}
          raterId={user.uid}
          raterRole={profile?.role || pendingRole}
          target={ratingTarget}
          t={t}
          onClose={() => setRatingTarget(null)}
          onRated={() => {
            setTrustToast(t.ratingSubmittedBadge);
            void loadRatingsByMe();
            void refreshEmployerRatings();
          }}
        />
      )}

      {/* Owner-Only Moderation & Deletion Review Modal */}
      {user && isOwnerEmailVerified(user.email, user.emailVerified) && (
        <OwnerModerationModal
          isOpen={ownerModOpen}
          ownerUid={user.uid}
          t={t}
          onClose={() => setOwnerModOpen(false)}
          onUpdated={() => {
            void refreshHiddenUsers();
            void refreshEmployerRatings();
          }}
        />
      )}

      {needRefresh && (
        <PWAUpdatePrompt
          t={t}
          onRefresh={() => void updateApp()}
          onDismiss={dismissUpdate}
        />
      )}
    </div>
  );
}
