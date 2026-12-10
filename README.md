# KaamSetu

Local daily-wage and shop-helper marketplace connecting city workers and shopkeepers across English, Hindi, Marathi, Bengali, and Tamil.

## Nearby Work by Live Location

- **Shopkeeper Work Location Picker**: Every new job post requires a work location (`lat`, `lng`, `geohash`, `locationLabel`). Shopkeepers can tap **Use my current location**, drag/tap a pin on an interactive Leaflet + OpenStreetMap map (no external map API key needed), or search any market/address via `/api/geocode` (OpenStreetMap Nominatim). When using the voice/text quick-fill parser, extracted city/area text is automatically geocoded to drop the map pin for confirmation.
- **Worker Live Proximity Search**: On the **Work Board**, workers can filter open work within **10 km**, **20 km**, or **30 km** using parallel `geofire-common` `geohashQueryBounds` Firestore queries (`status == 'open'`, `orderBy('geohash')`) followed by exact haversine distance filtering and nearest-first sorting. Each card displays distance (`X km away`) and a **Get directions** button opening Google Maps, alongside a **List / Map** view toggle and a manual area fallback if GPS permission is denied or unavailable.
- **Privacy Choice (Zero Worker Location Tracking)**: A worker's live GPS location (`navigator.geolocation.watchPosition`) is watched **only** while the Work Board is open and live location is active, re-querying only if the worker moves at least ~1 km, and is cleared immediately on tab switch or unmount. Worker live coordinates are kept strictly in browser memory and are **never stored in Firestore** or shared with anyone.

## Required Firestore Composite Index

For server-side geohash range queries on `jobs`, create the following composite index in the Firebase Console:

- Collection: `jobs`
- Fields: `status` (Ascending), `geohash` (Ascending)

## Guest Browsing & Phone Privacy Protection

- **Browse Before Sign-Up**: Signed-out visitors land directly on the **Work Board** with full access to live GPS nearby search (10 / 20 / 30 km), manual area search (`/api/geocode` and `/api/reverse-geocode` with per-IP rate limiting for guests), job details, cached translations, and the interactive map view.
- **Public Open Jobs vs. Protected User Data**: `firestore.rules` permits unauthenticated `get` and `list` access **only** for `jobs` with `status == 'open'` (and their cached `/jobs/{jobId}/translations/{lang}` subdocuments). Applications, chats, messages, private user docs (`/users/{id}/private/info`), and closed/paused/draft/cancelled jobs remain strictly authenticated and participant-scoped.
- **Phone Number Isolation (`/jobs/{jobId}/contact/info`)**: Because public `open` job documents are readable without login, exposing `contactPhone` directly on `/jobs/{jobId}` would allow unauthenticated scraping. New job posts leave `contactPhone: ""` on the public job document and store the phone number inside `/jobs/{jobId}/contact/info` (written atomically via `writeBatch`). Firestore rules allow `get` on that subdocument **only** for signed-in users (`isSignedIn()`) when `showPhone == true` (or by the employer), with `list` disabled. Guests see `"Sign in to see phone"`, while signed-in users tap **Show phone** to fetch and call.
- **Action-Gated Auth & Bookmarks**: Only **Apply**, **Chat**, **Call / Show phone**, **Save**, **Activity**, **Messages**, and **Publishing a post** require sign-in. Tapping any of those while signed out opens `AuthModal` with a clear reason and returns the user to the same job or resumes publishing after login. Signed-in users can also bookmark jobs in `/users/{userId}/savedJobs/{jobId}`.

## Low-Friction Job Posting & Anti-Spam Rate Limits

- **Fill Draft Before Sign-In**: Shopkeepers can open **Post Work** while signed out and fill out the complete form (with automatic `sessionStorage` + memory draft persistence and live map/geocoding support).
- **Phone OTP Publish & Auto-Publish**: Tapping **Publish Work Post** while signed out validates the draft, opens `AuthModal` directly on **Phone OTP** (pre-filled with their shop phone if entered), auto-creates a minimal shopper profile if needed, atomically publishes the job, clears the draft, and shows a live confirmation screen.
- **How `isVerifiedUser()` Works for Phone Auth**: `firestore.rules` defines `isVerifiedUser()` as `request.auth.token.email_verified == true || ('phone_number' in request.auth.token && request.auth.token.phone_number != null)`. Because Firebase Phone OTP proves possession of the phone number via `phone_number` in the ID token without issuing an `email_verified` claim, phone-authenticated shopkeepers satisfy `isVerifiedUser()` cleanly while unverified email accounts remain blocked.
- **Daily Anti-Spam Cap (Max 5 Jobs / User / Day)**: Every `/jobs/{jobId}` creation must atomically create or increment `/users/{userId}/rateLimits/jobPosts` inside the same `writeBatch` (`existsAfter`/`getAfter`). Rules strictly reject a 6th job within the active 24-hour `windowStart` window, forbid resetting `windowStart` early, and disable `delete` on `rateLimits/jobPosts`.


