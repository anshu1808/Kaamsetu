# KaamSetu

Local daily-wage and shop-helper marketplace connecting city workers and shopkeepers across English, Hindi, Marathi, Bengali, and Tamil.

## Nearby Work by Live Location & Offline PIN Directory

- **Google Places API (New) Server Proxy + State-Safe Offline PIN Directory**: `server.ts` proxies typed location search through `POST /api/places-search`, `POST /api/places-autocomplete`, and `POST /api/place-details` using **Google Places API (New)** (`GOOGLE_MAPS_API_KEY` secret kept strictly server-side with no `VITE_` key fallback, restricted to India, dedicated `placesAuthAndRateLimit` at 60/min & 600/hr, memory-cached, and protected by a global daily quota `GOOGLE_PLACES_DAILY_CAP`, default `1000`). When the key is missing or the daily cap is reached, `server.ts` falls back to `server/data/indiaPincodes.json.gz` + `server/indiaPincodeDirectory.ts` (**19,238** unique Indian PIN codes and **155,542** India Post office entries with city/PIN biasing and combined locality + PIN queries like `"Vastrapur 380015"`) and online OSM providers. Whenever a city or state hint is provided, cross-state fallback results are filtered out rather than returning a confident wrong-state location, and centroid/fallback matches are flagged `"Approximate - please confirm"`.
- **Paste Google Maps Link, External Maps & Satellite Toggle**: `PostJobForm` supports pasting `maps.app.goo.gl` or `google.com/maps` share links (`POST /api/resolve-maps-link` follows redirects safely and extracts coordinates + label), includes **Open in Google Maps** and **Search on Google** buttons in both `PostJobForm` and `JobDetailsModal`, and provides a single Map/Satellite icon toggle on `LocationPickerMap` and `JobsMapView` using OpenStreetMap and **Esri World Imagery** (never Google tiles inside Leaflet).
- **Shopkeeper Work Location Picker & Approximate Pin Confirmation**: Every new job post requires a work location (`lat`, `lng`, `geohash`, `locationLabel`). Whenever Gemini or a centroid-based PIN/area directory places a pin, it is marked **Approximate - please confirm on the map**, and `PostJobForm` blocks publishing until the shopkeeper moves the pin or taps **Confirm pin on map**.
- **Worker "Set your area" & Legacy Toggle**: Workers with no coordinates see an explicit **Set your area to see jobs** empty state supporting one-tap Live GPS or searching any city/market/6-digit PIN (kept strictly in browser memory, never stored in Firestore), plus a **Show jobs without location** toggle to include older jobs that lack coordinates. Open geocoded jobs are queried via parallel `geofire-common` `geohashQueryBounds` (`status == 'open'`, `orderBy('geohash')`) within **5–50 km** and sorted nearest-first.
- **Privacy Choice (Zero Worker Location Tracking)**: A worker's live GPS location (`navigator.geolocation.watchPosition`) or selected area anchor is kept strictly in browser memory and is **never stored in Firestore** or shared with anyone.

## Required Firestore Composite Index

For server-side geohash range queries on `jobs`, create the following composite index in the Firebase Console:

- Collection: `jobs`
- Fields: `status` (Ascending), `geohash` (Ascending)

## Guest Browsing & Phone Privacy Protection

- **Browse Before Sign-Up**: Signed-out visitors land directly on the **Work Board** with full access to live GPS nearby search (10 / 20 / 30 km), manual area search (`/api/places-search`, `/api/place-details`, `/api/geocode`, and `/api/reverse-geocode` with per-IP rate limiting for guests), job details, cached translations, and the interactive map view.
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
- **Anti-Spoofed Chat System Notices & <= 4 Doc-Access Lock**: When either side cancels or withdraws, `isLocked: true` is set on `chats/${jobId}_${workerId}` and a `messageType: 'system'` message (`"The employer cancelled this job"` or `"The worker withdrew"`) is written into the thread. `firestore.rules` uses the denormalized `chats/{chatId}.isLocked` flag so `messages/{messageId}` `create` uses strictly `<= 4` distinct document accesses (well under Firestore's 10-access limit), rejects `messageType: 'system'` and system-prefixed texts unless the application is or becomes cancelled/withdrawn, rejects normal messages once locked, and locks `ChatView` immediately.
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

## Trust & Safety, DPDP Privacy Compliance & Ratings

- **"Never Pay to Get a Job" & Fixed "Stay safe" Protection**: `NeverPayBanner` appears prominently across the Work Board, Job Details, and Apply modals, and a zero-AI translated `StaySafeCard` sits on Job Details and the Post-Job screen reminding users never to pay to get work, never to share UPI PIN or OTP, to meet in a public place during daytime, and to agree on wages and hours in chat first.
- **25-Second AI Timeouts & Manual Fallbacks**: Remaining AI helpers (quick-fill, voice form assistant, wage hint, translation, speech/transcription) enforce a 25-second client timeout with clear failure messages and manual fallbacks, while `server.ts` retries once with `GEMINI_FALLBACK_MODEL` on `404`/`403`/`400` model/config errors.
- **Report Auto-Hide (3 Distinct Reports), Owner Review & Block Lists**: Signed-in users can report another user (`targetType: 'user'`) or another employer's job post (`targetType: 'job'`) via `ReportBlockModal` (self-reporting own profile or own job is rejected by `firestore.rules`). Reports increment `/moderationQueue/{targetKey}` atomically; on the **3rd distinct report**, the job (`status: 'hidden'`, `hidden: true`) or user (`hidden: true` + `/hiddenUsers/{uid}`) is automatically hidden from public lists via the system-only `hidden` flag. The verified app owner (`anshu.accent@gmail.com`) sees an **Owner Review** modal (`OwnerModerationModal`) to review reported items and either **Dismiss & Restore** or **Keep Hidden**. Users can also block any account or hide any job post locally/in owner-only subcollections.
- **Privacy Policy, Terms, `SUPPORT_EMAIL` & Account Deletion Process**: `LegalDocsModal` provides localized **Privacy Policy (DPDP Act 2023)**, **Terms of Use & Safety Rules**, and grievance details driven by `SUPPORT_EMAIL` (`VITE_SUPPORT_EMAIL`). Sign-up requires explicit DPDP consent (`dpdpConsentAccepted: true`, `dpdpConsentAt: serverTimestamp()`, `dpdpConsentVersion: '2026-01'`), while legacy pre-consent accounts remain able to update existing profile fields seamlessly. Users can tap **Request account deletion** in **Profile** (`deletionRequests/{userId}`), and the verified app owner can click **Delete & Anonymize Data** in **Owner Review -> Deletion Requests** to delete the user's `users/{uid}`, `private/info`, `savedJobs`, `archivedJobs`, `blockedUsers`, `blockedJobs`, `rateLimits/jobPosts`, and `hiddenUsers/{uid}`, anonymize all `applications`, `chats`, `messages`, and `ratings`, and mark `/deletionRequests/{uid}` `completed`—then finish removing the Auth credential under **Firebase Console -> Authentication -> Users**.
- **Post-Work Anonymous 1–5 Star Ratings & Quick Tags**: Ratings unlock strictly after the shopkeeper clicks **Mark Work Done** (`status == 'closed'`) **AND** after the job's work date (`endDate || workDate` in `Asia/Kolkata`) has passed. Public listings filter strictly by `rateeId` with `limit <= 50` (client `ratingsByMe` uses deterministic `getDoc` lookups), omit `raterName` on creation (`!('raterName' in incoming())`), and display only stars and quick tags publicly.

## Firestore Rules Unit Tests

Security rules tests live in `firestore.rules.test.ts` (configured via `firebase.json` and `vitest`). With Java (JRE 11+) and Firebase CLI installed, run:

```bash
# Run once with automatic Firestore emulator lifecycle
firebase emulators:exec --only firestore "npm run test:rules"

# Or against an already running Firestore emulator on 127.0.0.1:8080
npm run test:rules
```
