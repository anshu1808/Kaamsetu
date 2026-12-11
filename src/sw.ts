import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { ExpirationPlugin } from 'workbox-expiration';
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
  type PrecacheEntry,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkOnly } from 'workbox-strategies';

export const OFFLINE_JOBS_CACHE_NAME = 'kaamsetu-last-viewed-jobs-v1';
export const OFFLINE_JOBS_CACHE_URL = '/__offline_cache/last-viewed-jobs.json';

declare global {
  interface Window {
    __WB_MANIFEST: Array<PrecacheEntry | string>;
  }
}

interface SwGlobalScope {
  location: Location;
  skipWaiting: () => Promise<void>;
  clients: {
    claim: () => Promise<void>;
  };
  addEventListener: (type: string, listener: (event: any) => void) => void;
}

const sw = self as unknown as SwGlobalScope;

cleanupOutdatedCaches();
const manifestEntries: Array<PrecacheEntry | string> = self.__WB_MANIFEST;
precacheAndRoute(manifestEntries);

const FIREBASE_BLOCKED_HOSTS = [
  'firestore.googleapis.com',
  'firebase.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firebasestorage.googleapis.com',
  'firebaseio.com',
];

// Strictly NEVER cache /api requests or Firebase / Firestore traffic
registerRoute(
  ({ url }) => url.origin === sw.location.origin && url.pathname.startsWith('/api'),
  new NetworkOnly()
);

registerRoute(
  ({ url }) =>
    FIREBASE_BLOCKED_HOSTS.some(
      (host) => url.hostname === host || url.hostname.endsWith(`.${host}`)
    ),
  new NetworkOnly()
);

// Serve cached last-viewed jobs JSON strictly from dedicated cache storage
registerRoute(
  ({ url, request }) =>
    request.method === 'GET' &&
    url.origin === sw.location.origin &&
    url.pathname === OFFLINE_JOBS_CACHE_URL,
  async ({ request }) => {
    const cache = await caches.open(OFFLINE_JOBS_CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    return new Response(JSON.stringify({ jobs: [], updatedAt: 0 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
);

// Cache Google Fonts stylesheets and webfont files for offline typography
registerRoute(
  ({ url }) => url.origin === 'https://fonts.googleapis.com',
  new CacheFirst({
    cacheName: 'kaamsetu-google-fonts-css-v1',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 }),
    ],
  })
);

registerRoute(
  ({ url }) => url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'kaamsetu-google-fonts-files-v1',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 }),
    ],
  })
);

// App-shell SPA navigation fallback when index.html is in the precache manifest (production)
const hasPrecachedIndex = manifestEntries.some((entry) => {
  const entryUrl = typeof entry === 'string' ? entry : entry.url;
  return entryUrl === '/index.html' || entryUrl === 'index.html';
});

if (hasPrecachedIndex) {
  registerRoute(
    new NavigationRoute(createHandlerBoundToURL('/index.html'), {
      denylist: [/^\/api\//, /^\/__offline_cache\//],
    })
  );
}

sw.addEventListener('activate', (event: { waitUntil: (p: Promise<unknown>) => void }) => {
  event.waitUntil(sw.clients.claim());
});

sw.addEventListener(
  'message',
  (event: { data?: { type?: string; payload?: unknown }; waitUntil?: (p: Promise<unknown>) => void }) => {
    const data = event.data;
    if (!data || typeof data.type !== 'string') return;

    if (data.type === 'SKIP_WAITING') {
      void sw.skipWaiting();
      return;
    }

    if (data.type === 'CACHE_LAST_VIEWED_JOBS' && event.waitUntil) {
      event.waitUntil(
        (async () => {
          try {
            const cache = await caches.open(OFFLINE_JOBS_CACHE_NAME);
            const body = JSON.stringify(data.payload ?? { jobs: [], updatedAt: Date.now() });
            await cache.put(
              OFFLINE_JOBS_CACHE_URL,
              new Response(body, {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
              })
            );
          } catch {
            // ignore cache storage errors
          }
        })()
      );
    }
  }
);
