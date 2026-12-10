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
