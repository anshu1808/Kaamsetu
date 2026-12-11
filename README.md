# KaamSetu

Local daily-wage and shop-helper marketplace connecting city workers and shopkeepers across English, Hindi, Marathi, Bengali, and Tamil.

## Nearby Work by Live Location

- **Shopkeeper Work Location Picker**: Every new job post requires a work location (`lat`, `lng`, `geohash`, `locationLabel`). Shopkeepers can tap **Use my current location**, drag/tap a pin on an interactive Leaflet + OpenStreetMap map (no external map API key needed), search any market/address/landmark/pincode via `/api/places-autocomplete` and `/api/geocode` (OpenStreetMap Nominatim + Photon + phonetic India locality index + `PIN` lookup), or tap **Pin Area on Map** directly under the Work Area field. When using the voice/text quick-fill parser, extracted city/area text is automatically geocoded to drop the map pin for confirmation.
- **Worker Location-Strict Proximity Search**: On the **Work Board**, workers see open work strictly within their selected radius (**10 km**, **20 km**, or **30 km**, anchored either to live GPS or their chosen/saved city/area/pincode) using parallel `geofire-common` `geohashQueryBounds` Firestore queries (`status == 'open'`, `orderBy('geohash')`) followed by exact haversine distance filtering and nearest-first sorting. Each card displays distance (`X km away`) and a **Get directions** button opening Google Maps, alongside a **List / Map** view toggle and a manual area/locality/pincode fallback.
- **Privacy Choice (Zero Worker Location Tracking)**: A worker's live GPS location (`navigator.geolocation.watchPosition`) is watched **only** while the Work Board is open and live location is active, re-querying only if the worker moves at least ~1 km, and is cleared immediately on tab switch or unmount. Worker live coordinates are kept strictly in browser memory and are **never stored in Firestore** or shared with anyone.

## Required Firestore Composite Index

For server-side geohash range queries on `jobs`, create the following composite index in the Firebase Console:

- Collection: `jobs`
- Fields: `status` (Ascending), `geohash` (Ascending)

## Guest Browsing & Phone Privacy Protection

- **Browse Before Sign-Up**: Signed-out visitors land directly on the **Work Board** with full access to live GPS nearby search (10 / 20 / 30 km), manual area search (`/api/geocode` and `/api/reverse-geocode` with per-IP rate limiting for guests), job details, cached translations, and the interactive map view.
- **Public Open Jobs vs. Protected User Data**: `firestore.rules` permits unauthenticated `get` and `list` access **only** for `jobs` with `status == 'open'` (and their cached `/jobs/{jobId}/translations/{lang}` subdocuments). Applications, chats, messages, private user docs (`/users/{id}/private/info`), and closed/filled/cancelled jobs remain strictly authenticated and participant-scoped.
- **Phone Number Isolation (`/jobs/{jobId}/contact/info`)**: Because public `open` job documents are readable without login, exposing `contactPhone` directly on `/jobs/{jobId}` would allow unauthenticated scraping. New job posts leave `contactPhone: ""` on the public job document and store the phone number inside `/jobs/{jobId}/contact/info` (written atomically via `writeBatch`). Firestore rules allow `get` on that subdocument **only** for signed-in users (`isSignedIn()`) when `showPhone == true` (or by the employer), with `list` disabled. Guests see `"Sign in to see phone"`, while signed-in users tap **Show phone** to fetch and call.
- **Action-Gated Auth & Bookmarks**: Only **Apply**, **Chat**, **Call / Show phone**, **Save**, **Activity**, **Messages**, and **Publishing a post** require sign-in. Tapping any of those while signed out opens `AuthModal` with a clear reason and returns the user to the same job or resumes publishing after login. Signed-in users can also bookmark jobs in `/users/{userId}/savedJobs/{jobId}`.

## Low-Friction Job Posting & Anti-Spam Rate Limits

- **Fill Draft Before Sign-In**: Shopkeepers can open **Post Work** while signed out and fill out the complete form (with automatic `sessionStorage` + memory draft persistence and live map/geocoding support).
- **Phone OTP Publish & Auto-Publish**: Tapping **Publish Work Post** while signed out validates the draft, opens `AuthModal` directly on **Phone OTP** (pre-filled with their shop phone if entered), auto-creates a minimal shopper profile if needed, atomically publishes the job, clears the draft, and shows a live confirmation screen.
- **How `isVerifiedUser()` Works for Phone Auth**: `firestore.rules` defines `isVerifiedUser()` as `request.auth.token.email_verified == true || ('phone_number' in request.auth.token && request.auth.token.phone_number != null)`. Because Firebase Phone OTP proves possession of the phone number via `phone_number` in the ID token without issuing an `email_verified` claim, phone-authenticated shopkeepers satisfy `isVerifiedUser()` cleanly while unverified email accounts remain blocked.
- **Daily Anti-Spam Cap (Max 5 Jobs / User / Day)**: Every `/jobs/{jobId}` creation must atomically create or increment `/users/{userId}/rateLimits/jobPosts` inside the same `writeBatch` (`existsAfter`/`getAfter`). Rules strictly reject a 6th job within the active 24-hour `windowStart` window, forbid resetting `windowStart` early, and disable `delete` on `rateLimits/jobPosts`.

## Cancel & Withdraw (Consistent Atomic Lifecycle)

- **Worker Application Withdrawal**: Applicants can withdraw their own `pending` or `accepted` application from **Activity -> My Applications** or from the **Job Details** modal with an inline confirmation and an optional reason (`cancelReason`, max 200 chars), setting `status: 'withdrawn'`, `cancelledBy: 'worker'`, and `cancelledAt: serverTimestamp()`.
- **Atomic & Chunked Shopkeeper Job Cancellation**: When a shopkeeper cancels an `open` or `filled` job from **Activity -> My Work Posts**, `cancelJobAtomically` splits writes into chunks under 450 operations (first chunk contains the job status update; subsequent chunks update remaining applications and chats, with automatic rule-lookup fallback and idempotent retry if any chunk fails partway). All `pending` or `accepted` applications transition to `status: 'cancelled_by_employer'` (`cancelledBy: 'employer'`, copying any `cancelReason` onto each application). `firestore.rules` verifies `getAfter(/databases/$(database)/documents/jobs/$(existing().jobId)).data.status == 'cancelled'` and blocks `accept`/`decline` decisions whenever the job is not `'open'` or `'filled'`.
- **Anti-Spoofed Chat System Notices & Rule-Enforced Lock**: When either side cancels or withdraws, a `messageType: 'system'` message (`"The employer cancelled this job"` or `"The worker withdrew"`) is written into the related chat thread (`chats/${jobId}_${workerId}`). `firestore.rules` rejects `messageType: 'system'` (and any text starting with those system prefixes) unless the related `applications/${jobId}_${workerId}` document is or becomes `'cancelled_by_employer'` or `'withdrawn'`, rejects normal messages on cancelled/withdrawn applications, and `ChatView` locks the composer strictly from the application's and job's status (`cancelled_by_employer`, `withdrawn`, `declined`, `cancelled`, `closed`).
- **Worker Recovery & Re-Apply (`jobId_workerId` Design)**: In **Activity -> My Applications**, jobs cancelled by the employer show a red **Job cancelled by employer** badge, the reason, and a one-tap **Find similar nearby jobs** button. Workers can apply freely to any *other* open job after withdrawing. Because application documents use deterministic IDs (`${jobId}_${workerId}`) and `withdrawn` is terminal in `firestore.rules`, same-job re-applications are intentionally blocked to prevent repeat-apply spam (if same-job re-apply is desired later, it can be enabled by adding a `withdrawn -> pending` branch in `firestore.rules` and using `updateDoc` in `ApplyModal`, or by switching to auto-generated document IDs).

## Worker Job Archive & Live AI Assistant Controls

- **Worker Remove & Archive**: On the **Work Board**, workers can remove unwanted job cards into an **Archived** list (persisted in owner-only `/users/{userId}/archivedJobs/{jobId}` for signed-in users and `localStorage` for guests) with an immediate **Undo** toast banner, and inspect or **Restore** archived jobs anytime from the **Archived** drawer on the Work Board or **My Activity**.
- **Partial Auto-Fill & Cancel/Erase Assistant**: The voice/text **AI Form Assistant** and **AI Quick-Fill** accept partial details (including short descriptions or follow-ups like `"add 2 days"`), immediately fill only the mentioned fields into the open form boxes without wiping prior entries, and include **Cancel & Erase Added** / **Clear All Boxes** actions to revert or wipe form inputs cleanly mid-flow.

## PWA & Offline Support

- **Web App Manifest & Icons**: `public/manifest.webmanifest` defines KaamSetu (`display: "standalone"`, teal `#0f766e` theme, `192x192`, `512x512`, and safe-padded `maskable` 512x512 PNG icons, plus `apple-touch-icon.png` and `icon.svg`), linked in `index.html`.
- **Service Worker & Cache Isolation (`src/sw.ts`)**: Precaches the app shell and webfont assets, stores up to 20 **last-viewed public job summaries** in dedicated Cache Storage (`kaamsetu-last-viewed-jobs-v1` + `localStorage` fallback) for offline viewing, and enforces `NetworkOnly` for all `/api/*`, `firestore.googleapis.com`, `identitytoolkit.googleapis.com`, `securetoken.googleapis.com`, and Firebase endpoints.
- **Offline, Install & Update UX**: Displays a live offline banner and **Last-viewed jobs (Offline)** board view when `navigator.onLine` is false, renders an in-app **Install app** button (handling `beforeinstallprompt` and iOS Safari instructions), and prompts users with **New version available — tap to refresh** on service worker updates.

## Production Build & Docker

- **Development-Only Test Seeding**: `handleSeedTestJobs` in `ActivityView.tsx` is strictly gated by `import.meta.env.DEV` so test job seeding never executes or appears in production builds.
- **Container Deployment**: Package `kaamsetu` builds via `npm run build` and runs with `NODE_ENV=production` listening on `PORT` (default `3000`) using the included `Dockerfile` (`node:22-slim`, `npm ci`, `npm run build`, `npm start`).
