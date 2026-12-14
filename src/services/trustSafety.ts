import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ALL_RATING_TAGS,
  BLUEPRINT_LIMITS,
  EmployerRatingSummary,
  ModerationQueueItem,
  RatingTag,
  ReportReason,
  ReportTargetType,
  UserRole,
  WorkRating,
} from '../types';
import { sanitizeText } from '../utils/dates';

export async function submitAbuseReport(params: {
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  targetTitle?: string;
  targetJobId?: string;
  reportedUserId?: string;
  reason: ReportReason;
  details?: string;
}): Promise<'created' | 'auto_hidden' | 'already_reported'> {
  const targetKey = `${params.targetType}_${params.targetId}`;
  const reportId = `${targetKey}_${params.reporterId}`;
  const reportRef = doc(db, 'reports', reportId);
  const queueRef = doc(db, 'moderationQueue', targetKey);
  const path = `reports/${reportId}`;

  try {
    const existing = await getDoc(reportRef);
    if (existing.exists()) {
      return 'already_reported';
    }
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code !== 'permission-denied' && code !== 'not-found') {
      handleFirestoreError(err, OperationType.GET, path);
    }
  }

  let existingQueue: Omit<ModerationQueueItem, 'id'> | null = null;
  try {
    const queueSnap = await getDoc(queueRef);
    if (queueSnap.exists()) {
      existingQueue = queueSnap.data() as Omit<ModerationQueueItem, 'id'>;
    }
  } catch {
    // Proceed cleanly if queue doc does not yet exist
  }

  const cleanDetails = sanitizeText(params.details || '', BLUEPRINT_LIMITS.REPORT_DETAILS_MAX);
  const reportPayload: Record<string, unknown> = {
    reporterId: params.reporterId,
    targetType: params.targetType,
    targetId: params.targetId,
    reason: params.reason,
    status: 'open',
    createdAt: serverTimestamp(),
  };

  if (params.targetJobId) {
    reportPayload.targetJobId = params.targetJobId;
  }
  if (params.reportedUserId && params.reportedUserId !== params.reporterId) {
    reportPayload.reportedUserId = params.reportedUserId;
  }
  if (cleanDetails) {
    reportPayload.details = cleanDetails;
  }

  const nextCount = existingQueue ? Number(existingQueue.reportCount || 0) + 1 : 1;
  const shouldHide = Boolean(existingQueue?.hidden) || nextCount >= 3;
  const cleanTitle =
    sanitizeText(params.targetTitle || '', 120) ||
    existingQueue?.targetTitle ||
    (params.targetType === 'job' ? 'Work Post' : 'User Account');
  const ownerId =
    params.targetType === 'user'
      ? params.targetId
      : params.reportedUserId || existingQueue?.targetOwnerId;

  const batch = writeBatch(db);
  batch.set(reportRef, reportPayload);

  if (!existingQueue) {
    batch.set(queueRef, {
      targetType: params.targetType,
      targetId: params.targetId,
      targetTitle: cleanTitle,
      ...(ownerId ? { targetOwnerId: ownerId } : {}),
      reportCount: 1,
      hidden: false,
      reviewStatus: 'pending',
      lastReason: params.reason,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(queueRef, {
      targetTitle: cleanTitle,
      ...(ownerId ? { targetOwnerId: ownerId } : {}),
      reportCount: nextCount,
      hidden: shouldHide,
      reviewStatus: shouldHide
        ? existingQueue.reviewStatus === 'reviewed'
          ? 'reviewed'
          : 'auto_hidden'
        : 'pending',
      lastReason: params.reason,
      updatedAt: serverTimestamp(),
    });
  }

  if (nextCount >= 3) {
    if (params.targetType === 'job') {
      batch.update(doc(db, 'jobs', params.targetId), {
        hidden: true,
        status: 'hidden',
        updatedAt: serverTimestamp(),
      });
    } else if (params.targetType === 'user') {
      batch.update(doc(db, 'users', params.targetId), {
        hidden: true,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'hiddenUsers', params.targetId), {
        uid: params.targetId,
        hidden: true,
        hiddenAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
    return shouldHide ? 'auto_hidden' : 'created';
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchHiddenUserIds(): Promise<Set<string>> {
  try {
    const snap = await getDocs(query(collection(db, 'hiddenUsers'), limit(100)));
    return new Set(snap.docs.map((d) => d.id));
  } catch {
    return new Set();
  }
}

export async function blockUserAccount(params: {
  uid: string;
  blockedUid: string;
  blockedName: string;
  reason?: string;
}): Promise<void> {
  if (!params.uid || !params.blockedUid || params.uid === params.blockedUid) return;
  const path = `users/${params.uid}/blockedUsers/${params.blockedUid}`;
  const cleanName =
    sanitizeText(params.blockedName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'User';
  const cleanReason = sanitizeText(params.reason || '', BLUEPRINT_LIMITS.BLOCK_REASON_MAX);

  const payload: Record<string, unknown> = {
    blockedUid: params.blockedUid,
    blockedName: cleanName,
    createdAt: serverTimestamp(),
  };
  if (cleanReason) {
    payload.reason = cleanReason;
  }

  try {
    await setDoc(doc(db, 'users', params.uid, 'blockedUsers', params.blockedUid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function unblockUserAccount(uid: string, blockedUid: string): Promise<void> {
  const path = `users/${uid}/blockedUsers/${blockedUid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'blockedUsers', blockedUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function blockJobPost(params: {
  uid: string;
  jobId: string;
  jobTitle: string;
  shopName: string;
}): Promise<void> {
  const path = `users/${params.uid}/blockedJobs/${params.jobId}`;
  try {
    await setDoc(doc(db, 'users', params.uid, 'blockedJobs', params.jobId), {
      jobId: params.jobId,
      jobTitle: sanitizeText(params.jobTitle, BLUEPRINT_LIMITS.JOB_TITLE_MAX) || 'Work Post',
      shopName: sanitizeText(params.shopName, BLUEPRINT_LIMITS.SHOP_NAME_MAX) || 'Shop',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function unblockJobPost(uid: string, jobId: string): Promise<void> {
  const path = `users/${uid}/blockedJobs/${jobId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'blockedJobs', jobId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function submitWorkRating(params: {
  jobId: string;
  jobTitle: string;
  applicationId: string;
  raterId: string;
  raterRole: UserRole;
  rateeId: string;
  rateeName: string;
  rateeRole: UserRole;
  stars: number;
  tags: RatingTag[];
  comment?: string;
}): Promise<void> {
  const ratingId = `${params.jobId}_${params.raterId}_${params.rateeId}`;
  const path = `ratings/${ratingId}`;
  const allowedTagSet = new Set<string>(ALL_RATING_TAGS);
  const cleanTags = Array.from(
    new Set(params.tags.filter((tag) => allowedTagSet.has(tag)))
  ).slice(0, BLUEPRINT_LIMITS.RATING_TAGS_MAX) as RatingTag[];
  const cleanStars = Math.max(1, Math.min(5, Math.round(params.stars)));
  const cleanComment = sanitizeText(params.comment || '', BLUEPRINT_LIMITS.RATING_COMMENT_MAX);

  const payload: Record<string, unknown> = {
    jobId: params.jobId,
    jobTitle: sanitizeText(params.jobTitle, BLUEPRINT_LIMITS.JOB_TITLE_MAX) || 'Work',
    applicationId: params.applicationId,
    raterId: params.raterId,
    raterRole: params.raterRole,
    rateeId: params.rateeId,
    rateeName: sanitizeText(params.rateeName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'User',
    rateeRole: params.rateeRole,
    stars: cleanStars,
    tags: cleanTags,
    createdAt: serverTimestamp(),
  };

  if (cleanComment) {
    payload.comment = cleanComment;
  }

  try {
    await setDoc(doc(db, 'ratings', ratingId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function summarizeRatingsForList(ratings: WorkRating[]): EmployerRatingSummary | null {
  if (!ratings.length) return null;
  let totalStars = 0;
  const tagCounts = new Map<RatingTag, number>();
  for (const r of ratings) {
    totalStars += Number(r.stars) || 0;
    for (const tag of r.tags || []) {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
  }
  const average = Number((totalStars / ratings.length).toFixed(1));
  const topTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([tag]) => tag);

  return {
    average,
    count: ratings.length,
    topTags,
  };
}

export async function fetchEmployerRatingsBatch(
  employerIds: string[]
): Promise<Record<string, EmployerRatingSummary>> {
  const uniqueIds = Array.from(
    new Set(employerIds.filter((id) => id && !id.startsWith('sample_')))
  );
  if (uniqueIds.length === 0) return {};

  const grouped = new Map<string, WorkRating[]>();
  const chunks: string[][] = [];
  for (let i = 0; i < uniqueIds.length; i += 10) {
    chunks.push(uniqueIds.slice(i, i + 10));
  }

  for (const chunk of chunks) {
    try {
      const snap = await getDocs(
        query(collection(db, 'ratings'), where('rateeId', 'in', chunk), limit(50))
      );
      for (const d of snap.docs) {
        const rating = { id: d.id, ...(d.data() as Omit<WorkRating, 'id'>) };
        if (rating.rateeRole !== 'shopper') continue;
        const list = grouped.get(rating.rateeId) || [];
        list.push(rating);
        grouped.set(rating.rateeId, list);
      }
    } catch {
      // Keep job browsing resilient even if offline or rate-limited
    }
  }

  const summaries: Record<string, EmployerRatingSummary> = {};
  for (const [empId, list] of grouped.entries()) {
    const summary = summarizeRatingsForList(list);
    if (summary) summaries[empId] = summary;
  }
  return summaries;
}
