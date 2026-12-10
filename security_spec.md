# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **PII Isolation**: User email and private phone in `/users/{userId}/private/info` are readable and writable strictly by `request.auth.uid == userId`.
2. **Identity Integrity**: Every document containing an author/owner/sender/worker/employer UID MUST strictly match `request.auth.uid` on creation and remain immutable on update.
3. **Master Gate for Chats**: Messages in `/chats/{chatId}/messages/{messageId}` MUST validate against parent `/chats/{chatId}` so only the two participants (`workerId` or `employerId`) can read or send messages.
4. **Relational Existence**: Applications and Chats MUST verify via `exists()` and `get()` that the referenced `/jobs/{jobId}` exists and `employerId` matches the job's real `employerId`.
5. **Temporal Integrity**: `createdAt` and `updatedAt` MUST equal `request.time`.
6. **Terminal State Locking**: Once a job status is `closed`, or an application status is `accepted` or `declined`, further state transitions are blocked.
7. **Translation Cache Integrity**: Cached translations at `/jobs/{jobId}/translations/{lang}` enforce valid language keys (`en|hi|mr|bn|ta`), Master Gate checks on parent job visibility, `cachedBy == request.auth.uid`, and block `list` scraping.
8. **Server-Side AI Proxy & Rate Limits**: All Gemini API calls run strictly on the Express backend (`/api/ai/*`), require a verified Firebase ID token, validate structured JSON schemas, and enforce per-user sliding-window rate limits.
9. **Geolocation Integrity & Worker Privacy**: New jobs MUST provide valid coordinates (`lat` in `[-90, 90]`, `lng` in `[-180, 180]`), a 6–12 char lowercase alphanumeric `geohash`, and a 2–160 char `locationLabel`. Worker live coordinates stay strictly in browser memory and are NEVER persisted to Firestore.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Job Creation**: Unauthenticated user tries to create `/jobs/job1`.
2. **Unverified Email Spoofing**: User with `email_verified: false` tries to create `/jobs/job1`.
3. **Identity Spoofing on Job**: User A creates a job with `employerId: "userB"`.
4. **Ghost Field Injection (Shadow Update)**: User A creates `/users/userA` with an extra `isAdmin: true` field.
5. **PII Blanket Read**: User B attempts `get` on `/users/userA/private/info`.
6. **ID Poisoning**: User A attempts to create `/jobs/` with a 200-character or special-char ID (`bad$id`).
7. **Resource Exhaustion (1MB String)**: User A submits a 5000-character `title` or `description` on `/jobs/job1`.
8. **Negative / Abusive Wage**: User A submits `wageAmount: -500` or `workersNeeded: 9999`.
9. **Unauthorized Job Mutation**: Worker B attempts to update `wageAmount` or `status` on Shopper A's job.
10. **Terminal State Bypass**: Shopper A attempts to reopen a `closed` job or re-decide an `accepted` application.
11. **Chat Hijacking**: User C (not `workerId` and not `employerId`) tries to read or post to `/chats/{chatId}/messages/{msgId}`.
12. **Client Timestamp Forgery**: User A creates a message, job, or translation cache doc with a backdated client timestamp instead of `serverTimestamp()`.
13. **Invalid Translation Language / Parent Bypass**: User tries to cache a translation under `/jobs/nonexistent/translations/xx` or list `/jobs/{jobId}/translations`.
14. **Invalid / Partial Geolocation Coordinates**: User creates a job with `lat: 120`, `lng: -200`, invalid `geohash: "BAD!"`, or missing `geohash` when `lat` is present.
