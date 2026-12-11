# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **PII Isolation**: User email and private phone in `/users/{userId}/private/info` are readable and writable strictly by `request.auth.uid == userId`.
2. **Identity Integrity**: Every document containing an author/owner/sender/worker/employer UID MUST strictly match `request.auth.uid` on creation and remain immutable on update.
3. **Master Gate for Chats**: Messages in `/chats/{chatId}/messages/{messageId}` MUST validate against parent `/chats/{chatId}` so only the two participants (`workerId` or `employerId`) can read or send messages.
4. **Relational Existence**: Applications and Chats MUST verify via `exists()` and `get()` that the referenced `/jobs/{jobId}` exists and `employerId` matches the job's real `employerId`.
5. **Temporal Integrity**: `createdAt` and `updatedAt` MUST equal `request.time`.
6. **Terminal State Locking**: Once a job status is `closed` or `cancelled`, or an application status is `declined` or `withdrawn`, further state transitions are blocked. Accepted applications (`accepted`) may only transition to `withdrawn` when updated by the applicant (`workerId == request.auth.uid`).
7. **Translation Cache Integrity**: Cached translations at `/jobs/{jobId}/translations/{lang}` enforce valid language keys (`en|hi|mr|bn|ta`), Master Gate checks on parent job visibility, `cachedBy == request.auth.uid`, and block `list` scraping.
8. **Server-Side AI Proxy & Rate Limits**: All Gemini API calls run strictly on the Express backend (`/api/ai/*`), require a verified Firebase ID token, validate structured JSON schemas, and enforce per-user sliding-window rate limits.
9. **Geolocation Integrity & Worker Privacy**: New jobs MUST provide valid coordinates (`lat` in `[-90, 90]`, `lng` in `[-180, 180]`), a 6–12 char lowercase alphanumeric `geohash`, and a 2–160 char `locationLabel`. Worker live coordinates stay strictly in browser memory and are NEVER persisted to Firestore.
10. **Public Browsing & Phone PII Isolation**: Unauthenticated visitors may `get` and `list` only `status == 'open'` jobs. New job docs store an empty `contactPhone: ""` on `/jobs/{jobId}`, while the actual shopkeeper phone number is stored in `/jobs/{jobId}/contact/info`, readable strictly by signed-in users (`isSignedIn()`) and only when `showPhone == true` (or by the job owner). Bookmarked jobs live in owner-only `/users/{userId}/savedJobs/{jobId}`.
11. **Phone-OTP Verification & Daily Job Anti-Spam Cap**: `isVerifiedUser()` accepts both email-verified accounts (`request.auth.token.email_verified == true`) and Firebase Phone OTP users (`'phone_number' in request.auth.token && request.auth.token.phone_number != null`), because Firebase Phone Auth verifies possession of the SIM/number without issuing an email claim. Every `/jobs/{jobId}` creation MUST atomically create or increment `/users/{uid}/rateLimits/jobPosts` in the same `writeBatch`, capping each user to **5 new jobs per 24-hour window** (`delete` disabled, early `windowStart` reset blocked).
12. **Multi-Day Ranges, Sub-Category & Pincode Bounds**: Optional `numberOfDays` (`1..90`), `endDate` (`YYYY-MM-DD`), `subCategory` (`<= 60` chars), and `pincode` (`<= 10` chars) are strictly type- and size-bounded on `/jobs/{jobId}` in both `create` and `update`.
13. **Cancel & Withdraw Integrity**: Optional `cancelReason` (`<= 200` chars), `cancelledBy` (`'worker' | 'employer'`), and `cancelledAt` (must equal `request.time`) are forbidden on creation and permitted only on valid status transitions: the job owner (`employerId == request.auth.uid`) cancelling an `open` or `filled` job (`status == 'cancelled'`, `cancelledBy == 'employer'`), or the applicant (`workerId == request.auth.uid`) withdrawing a `pending` or `accepted` application (`status == 'withdrawn'`, `cancelledBy == 'worker'`).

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
10. **Terminal State Bypass**: Shopper A attempts to reopen a `closed` or `cancelled` job, or re-decide a `declined` / `withdrawn` application, or Worker B attempts to withdraw an already-withdrawn or declined application.
11. **Chat Hijacking**: User C (not `workerId` and not `employerId`) tries to read or post to `/chats/{chatId}/messages/{msgId}`.
12. **Client Timestamp Forgery**: User A creates a message, job, or translation cache doc with a backdated client timestamp instead of `serverTimestamp()`.
13. **Invalid Translation Language / Parent Bypass**: User tries to cache a translation under `/jobs/nonexistent/translations/xx` or list `/jobs/{jobId}/translations`.
14. **Invalid / Partial Geolocation Coordinates**: User creates a job with `lat: 120`, `lng: -200`, invalid `geohash: "BAD!"`, or missing `geohash` when `lat` is present.
15. **Unauthenticated Phone / Private Subcollection Scraping**: An unauthenticated visitor tries to `get` `/jobs/{jobId}/contact/info` or `list` `/jobs` without `status == 'open'`, or a user creates a public job with a non-empty `contactPhone` on `/jobs/{jobId}`.
16. **Daily Job Spam Bypass**: A user creates `/jobs/{jobId}` without atomically updating `/users/{uid}/rateLimits/jobPosts`, submits a 6th job within 24 hours (`count: 6`), resets `windowStart` early before 24 hours have passed, or attempts to delete `/users/{uid}/rateLimits/jobPosts`.
17. **Unauthorized Cancel / Withdraw or Reason Abuse**: An employer tries to set a worker's application to `withdrawn`, a worker tries to set an employer's job to `cancelled`, or either party submits `cancelReason` over 200 chars or spoofs `cancelledBy` / `cancelledAt`.
