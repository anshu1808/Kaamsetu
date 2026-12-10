import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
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
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Briefcase,
  Globe,
  List,
  Loader2,
  LocateFixed,
  LogOut,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  PlusCircle,
  Search,
  ShieldCheck,
  UserCircle2,
  ClipboardList,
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
import { LandingView } from './components/LandingView';
import { JobCard } from './components/JobCard';
import { JobsMapView, JobWithDistance } from './components/JobsMapView';
import { PostJobForm } from './components/PostJobForm';
import { ApplyModal } from './components/ApplyModal';
import { ActivityView } from './components/ActivityView';
import { ChatView } from './components/ChatView';
import { HelperChatDrawer } from './components/HelperChatDrawer';
import { geocodeAddressClient } from './services/aiClient';
import { sanitizeText } from './utils/dates';
import { computeDistanceKm, getGeohashBounds } from './utils/geo';

type ActiveTab = 'board' | 'post' | 'activity' | 'messages';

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
  const [pendingRole, setPendingRole] = useState<UserRole>('worker');
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('board');
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [applyTargetJob, setApplyTargetJob] = useState<JobPosting | null>(null);

  // Live Firestore collections
  const [openJobs, setOpenJobs] = useState<JobPosting[]>([]);
  const [myJobs, setMyJobs] = useState<JobPosting[]>([]);
  const [myApplications, setMyApplications] = useState<JobApplication[]>([]);
  const [incomingApplications, setIncomingApplications] = useState<JobApplication[]>([]);
  const [workerChats, setWorkerChats] = useState<ChatThread[]>([]);
  const [employerChats, setEmployerChats] = useState<ChatThread[]>([]);

  // Job board filters & AI helpers
  const [searchQuery, setSearchQuery] = useState('');
  const [scheduleFilter, setScheduleFilter] = useState<'all' | ScheduleType>('all');
  const [wageFilter, setWageFilter] = useState<'all' | WageType>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | JobCategory>('all');
  const [autoTranslate, setAutoTranslate] = useState(false);
  const [helperOpen, setHelperOpen] = useState(false);
  const [helperJobContext, setHelperJobContext] = useState<JobPosting | null>(null);

  // Nearby work & live location (worker coordinates stay strictly in browser memory)
  const [nearbyActive, setNearbyActive] = useState(false);
  const [radiusKm, setRadiusKm] = useState<10 | 20 | 30>(10);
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
  const [manualAreaLoading, setManualAreaLoading] = useState(false);
  const [manualAreaError, setManualAreaError] = useState<string | null>(null);
  const [nearbyJobs, setNearbyJobs] = useState<JobPosting[]>([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [indexWarningUrl, setIndexWarningUrl] = useState<string | null>(null);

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
        setOpenJobs([]);
        setMyJobs([]);
        setMyApplications([]);
        setIncomingApplications([]);
        setWorkerChats([]);
        setEmployerChats([]);
        setNearbyActive(false);
        setWorkerCoords(null);
        setQueryCenter(null);
        queryCenterRef.current = null;
        setGpsWatching(false);
        setGpsStatus('idle');
        setNearbyJobs([]);
        setManualAreaLabel(null);
        setIndexWarningUrl(null);
      }
    });
    return unsub;
  }, []);

  // Load user profile + private info once signed in
  const loadUserProfile = async (uid: string) => {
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

      if (pubSnap && pubSnap.exists()) {
        const data = pubSnap.data() as UserPublicProfile;
        setProfile(data);
        if (data.preferredLanguage && TRANSLATIONS[data.preferredLanguage]) {
          handleLanguageChange(data.preferredLanguage);
        }
        setOnboardingOpen(false);
      } else {
        setProfile(null);
        setOnboardingOpen(true);
      }

      if (privSnap && privSnap.exists()) {
        setPrivateInfo(privSnap.data() as UserPrivateInfo);
      } else {
        setPrivateInfo(null);
      }
    } finally {
      setProfileLoading(false);
    }
  };

  const uid = user?.uid || null;

  useEffect(() => {
    if (!authReady || !uid) return;
    loadUserProfile(uid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, uid]);

  // Live Firestore listeners (only when authenticated)
  useEffect(() => {
    if (!authReady || !uid) return;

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

    return () => {
      unsubOpenJobs();
      unsubMyJobs();
      unsubMyApps();
      unsubIncomingApps();
      unsubWorkerChats();
      unsubEmployerChats();
    };
  }, [authReady, uid]);

  // Watch live GPS only while Work Board is open and GPS mode is active (never write to Firestore)
  useEffect(() => {
    if (!authReady || !uid || activeTab !== 'board' || !gpsWatching) return;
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
  }, [authReady, uid, activeTab, gpsWatching]);

  // Parallel geohashQueryBounds queries when Near Me is active
  useEffect(() => {
    if (!authReady || !uid || !nearbyActive || !queryCenter) {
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
  }, [authReady, uid, nearbyActive, queryCenter, radiusKm]);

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

  const handleSelectRadius = (r: 10 | 20 | 30) => {
    setRadiusKm(r);
    if (workerCoords) {
      setNearbyActive(true);
    } else {
      handleStartLiveLocation();
    }
  };

  const handleShowAll = () => {
    setNearbyActive(false);
  };

  const handleManualAreaSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const q = manualAreaInput.trim();
    if (!q) return;
    setManualAreaLoading(true);
    setManualAreaError(null);
    try {
      const geo = await geocodeAddressClient(q);
      setGpsWatching(false);
      setGpsStatus('idle');
      const nextCenter = { lat: geo.lat, lng: geo.lng };
      setWorkerCoords(nextCenter);
      queryCenterRef.current = nextCenter;
      setQueryCenter(nextCenter);
      setManualAreaLabel(geo.label);
      setNearbyActive(true);
      setShowManualArea(false);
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

  const filteredJobs = useMemo<JobWithDistance[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const useNearbyFilter = nearbyActive && !!workerCoords;
    const pool = useNearbyFilter && !indexWarningUrl ? nearbyJobs : openJobs;

    const results: JobWithDistance[] = [];
    for (const job of pool) {
      if (scheduleFilter !== 'all' && job.scheduleType !== scheduleFilter) continue;
      if (wageFilter !== 'all' && job.wageType !== wageFilter) continue;
      if (categoryFilter !== 'all' && job.category !== categoryFilter) continue;
      if (q) {
        const hay = `${job.title} ${job.description} ${job.shopName} ${job.city} ${job.area} ${job.locationLabel || ''}`.toLowerCase();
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

      if (useNearbyFilter) {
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
    openJobs,
    nearbyJobs,
    nearbyActive,
    workerCoords,
    indexWarningUrl,
    radiusKm,
    searchQuery,
    scheduleFilter,
    wageFilter,
    categoryFilter,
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

  const handleOpenAuth = (role: UserRole) => {
    setPendingRole(role);
    setAuthModalOpen(true);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveTab('board');
    setActiveChatId(null);
  };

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
              setActiveTab('board');
            }}
            className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            {t.brand}
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          {user ? (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <button
                type="button"
                onClick={() => setActiveTab('board')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeTab === 'board'
                    ? 'border-teal-700 text-slate-900 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {t.navWorkBoard}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('post')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeTab === 'post'
                    ? 'border-teal-700 text-slate-900 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {t.navPostWork}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('activity')}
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
                onClick={() => setActiveTab('messages')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeTab === 'messages'
                    ? 'border-teal-700 text-slate-900 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {t.navMessages}
              </button>
            </nav>
          ) : (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <a
                href="#sample-board"
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                {t.navFindWork}
              </a>
              <a
                href="#roles"
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                {t.navHireHelpers}
              </a>
              <a
                href="#how-it-works"
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                {t.navHowItWorks}
              </a>
              <a
                href="#safety"
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                {t.navSafety}
              </a>
            </nav>
          )}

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
                  {profile.role === 'worker' ? t.iNeedWorkBtn : t.iOfferWorkBtn} ·{' '}
                  <strong className="text-slate-800">{profile.city}</strong>
                </span>
              )}
              <button
                type="button"
                onClick={() => setOnboardingOpen(true)}
                className="font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap"
              >
                {t.switchRoleBtn}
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
      ) : !user ? (
        <LandingView t={t} onOpenAuth={handleOpenAuth} />
      ) : (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {profileLoading && !profile ? (
            <div className="h-48 bg-white border border-slate-200 rounded-2xl animate-pulse" />
          ) : (
            <>
              {activeTab === 'board' && (
                <div className="space-y-5">
                  {/* Near Me Live Location Bar */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 mr-1">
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

                        {([10, 20, 30] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => handleSelectRadius(r)}
                            className={`min-h-[40px] px-3 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap font-mono-num ${
                              nearbyActive && radiusKm === r
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {r} {t.radiusKm}
                          </button>
                        ))}

                        <button
                          type="button"
                          onClick={handleShowAll}
                          className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap ${
                            !nearbyActive
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {t.showAllJobsBtn}
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowManualArea((prev) => !prev)}
                          className="min-h-[40px] px-3 py-2 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
                        >
                          {t.setAreaBtn}
                        </button>
                      </div>

                      {/* List / Map View Toggle */}
                      <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl">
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

                    {manualAreaLabel && nearbyActive && (
                      <p className="text-xs text-slate-600">
                        <span className="font-semibold text-slate-800">{manualAreaLabel}</span>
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
                      <form onSubmit={handleManualAreaSubmit} className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={manualAreaInput}
                          onChange={(e) => setManualAreaInput(e.target.value)}
                          placeholder={t.manualAreaFallback}
                          className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                        <button
                          type="submit"
                          disabled={manualAreaLoading || !manualAreaInput.trim()}
                          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-xl whitespace-nowrap"
                        >
                          {manualAreaLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>{t.setAreaBtn}</span>
                        </button>
                      </form>
                    )}

                    {manualAreaError && (
                      <p className="text-xs text-red-700">{manualAreaError}</p>
                    )}

                    {indexWarningUrl && nearbyActive && (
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

                  {/* Search & Filter Toolbar */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col md:flex-row gap-3">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder={t.searchPlaceholder}
                          className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      </div>

                      <select
                        value={wageFilter}
                        onChange={(e) => setWageFilter(e.target.value as 'all' | WageType)}
                        className="px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                      >
                        <option value="all">{t.allRates}</option>
                        <option value="daily">{t.wageTypes.daily}</option>
                        <option value="hourly">{t.wageTypes.hourly}</option>
                        <option value="monthly">{t.wageTypes.monthly}</option>
                        <option value="festival">{t.wageTypes.festival}</option>
                      </select>

                      <select
                        value={categoryFilter}
                        onChange={(e) =>
                          setCategoryFilter(e.target.value as 'all' | JobCategory)
                        }
                        className="px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                      >
                        <option value="all">{t.allCategories}</option>
                        {(Object.keys(t.categories) as JobCategory[]).map((cat) => (
                          <option key={cat} value={cat}>
                            {t.categories[cat]}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Date Segmented Tabs + Auto-Translate & Help Guide */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'all', label: t.allDates },
                            { id: 'today', label: t.schedules.today },
                            { id: 'tomorrow', label: t.schedules.tomorrow },
                            { id: 'day_after', label: t.schedules.day_after },
                            { id: 'specific_date', label: t.schedules.specific_date },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setScheduleFilter(tab.id)}
                            className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                              scheduleFilter === tab.id
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer min-h-[38px]">
                          <input
                            type="checkbox"
                            checked={autoTranslate}
                            onChange={(e) => setAutoTranslate(e.target.checked)}
                            className="w-4 h-4 accent-teal-700 rounded"
                          />
                          <span>{t.aiAutoTranslateToggle}</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setHelperJobContext(null);
                            setHelperOpen(true);
                          }}
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                        >
                          <ShieldCheck className="w-4 h-4 shrink-0" />
                          <span>{t.helperBotTitle}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Jobs List or Map View */}
                  {nearbyLoading && nearbyActive ? (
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
                          {radiusKm < 30 && (
                            <button
                              type="button"
                              onClick={() => setRadiusKm(radiusKm === 10 ? 20 : 30)}
                              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
                            >
                              <span>
                                {t.widenRadiusBtn.replace(
                                  '{nextRadius}',
                                  String(radiusKm === 10 ? 20 : 30)
                                )}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={handleShowAll}
                            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl"
                          >
                            <span>{t.showAllJobsBtn}</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-xl mx-auto">
                        <Briefcase className="w-8 h-8 text-slate-400 mx-auto mb-3" />
                        <h2 className="text-lg font-bold text-slate-900">{t.noJobsFound}</h2>
                        <p className="text-sm text-slate-600 mt-1">{t.noJobsSub}</p>
                        <button
                          type="button"
                          onClick={() => setActiveTab('post')}
                          className="mt-5 min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
                        >
                          <PlusCircle className="w-4 h-4" />
                          <span>{t.navPostWork}</span>
                        </button>
                      </div>
                    )
                  ) : viewMode === 'map' ? (
                    <JobsMapView
                      jobs={filteredJobs}
                      workerCoords={workerCoords}
                      currentUid={user.uid}
                      language={language}
                      autoTranslate={autoTranslate}
                      myApplications={myApplications}
                      t={t}
                      onApply={(target) => setApplyTargetJob(target)}
                      onAskSafety={(target) => {
                        setHelperJobContext(target);
                        setHelperOpen(true);
                      }}
                      onChat={(target) =>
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
                        })
                      }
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
                            currentUid={user.uid}
                            language={language}
                            autoTranslate={autoTranslate}
                            application={myApp}
                            t={t}
                            onApply={(target) => setApplyTargetJob(target)}
                            onAskSafety={(target) => {
                              setHelperJobContext(target);
                              setHelperOpen(true);
                            }}
                            onChat={(target) =>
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
                              })
                            }
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'post' &&
                (profile ? (
                  <PostJobForm
                    profile={profile}
                    defaultPhone={privateInfo?.phone || user.phoneNumber || ''}
                    language={language}
                    t={t}
                    onPublished={() => setActiveTab('activity')}
                  />
                ) : (
                  <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center">
                    <h2 className="text-lg font-bold text-slate-900">{t.profileTitle}</h2>
                    <button
                      type="button"
                      onClick={() => setOnboardingOpen(true)}
                      className="mt-4 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                    >
                      {t.saveProfileBtn}
                    </button>
                  </div>
                ))}

              {activeTab === 'activity' && (
                <ActivityView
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
                  onGoToPost={() => setActiveTab('post')}
                  onGoToBoard={() => setActiveTab('board')}
                />
              )}

              {activeTab === 'messages' && (
                <ChatView
                  uid={user.uid}
                  displayName={
                    profile?.displayName || user.displayName || user.email || 'User'
                  }
                  threads={allThreads}
                  activeChatId={activeChatId}
                  t={t}
                  onSelectChat={setActiveChatId}
                />
              )}
            </>
          )}
        </main>
      )}

      {/* Mobile Bottom Navigation Bar (only when signed in; <= 15% mobile sticky cap) */}
      {user && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 h-14"
        >
          <button
            type="button"
            onClick={() => setActiveTab('board')}
            className={`flex flex-col items-center justify-center min-h-[44px] ${
              activeTab === 'board' ? 'text-teal-700 font-semibold' : 'text-slate-600'
            }`}
          >
            <Briefcase className="w-5 h-5" />
            <span className="text-[10px] mt-0.5 truncate max-w-[72px]">{t.navWorkBoard}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('post')}
            className={`flex flex-col items-center justify-center min-h-[44px] ${
              activeTab === 'post' ? 'text-teal-700 font-semibold' : 'text-slate-600'
            }`}
          >
            <PlusCircle className="w-5 h-5" />
            <span className="text-[10px] mt-0.5 truncate max-w-[72px]">{t.navPostWork}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('activity')}
            className={`flex flex-col items-center justify-center min-h-[44px] ${
              activeTab === 'activity' ? 'text-teal-700 font-semibold' : 'text-slate-600'
            }`}
          >
            <ClipboardList className="w-5 h-5" />
            <span className="text-[10px] mt-0.5 truncate max-w-[72px]">{t.navMyActivity}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('messages')}
            className={`flex flex-col items-center justify-center min-h-[44px] ${
              activeTab === 'messages' ? 'text-teal-700 font-semibold' : 'text-slate-600'
            }`}
          >
            <MessageSquare className="w-5 h-5" />
            <span className="text-[10px] mt-0.5 truncate max-w-[72px]">{t.navMessages}</span>
          </button>
        </nav>
      )}

      {/* Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        initialRole={pendingRole}
        t={t}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(chosenRole) => {
          setPendingRole(chosenRole);
          setAuthModalOpen(false);
          if (chosenRole === 'shopper') {
            setActiveTab('post');
          } else {
            setActiveTab('board');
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
          canClose={!!profile}
          onClose={() => setOnboardingOpen(false)}
          onSaved={(savedLang) => {
            handleLanguageChange(savedLang);
            setOnboardingOpen(false);
            loadUserProfile(user.uid);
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
      {user && (
        <HelperChatDrawer
          isOpen={helperOpen}
          language={language}
          role={profile?.role || pendingRole}
          jobContext={helperJobContext}
          t={t}
          onClose={() => setHelperOpen(false)}
        />
      )}
    </div>
  );
}
