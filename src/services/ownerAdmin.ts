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
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  AbuseReport,
  AccountDeletionRequest,
  APP_OWNER_EMAIL,
  ModerationQueueItem,
} from '../types';

export function isOwnerEmailVerified(email?: string | null, emailVerified?: boolean): boolean {
  return Boolean(
    emailVerified &&
      email &&
      email.trim().toLowerCase() === APP_OWNER_EMAIL.toLowerCase()
  );
}

export interface OwnerModerationSnapshot {
  queue: ModerationQueueItem[];
  reports: AbuseReport[];
  deletionRequests: AccountDeletionRequest[];
}

export async function fetchOwnerModerationSnapshot(): Promise<OwnerModerationSnapshot> {
  const [queueSnap, reportsSnap, deletionSnap] = await Promise.all([
    getDocs(query(collection(db, 'moderationQueue'), limit(100))),
    getDocs(query(collection(db, 'reports'), limit(100))),
    getDocs(query(collection(db, 'deletionRequests'), limit(100))),
  ]);

  const queue = queueSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<ModerationQueueItem, 'id'>) }))
    .sort((a, b) => Number(b.reportCount || 0) - Number(a.reportCount || 0));

  const reports = reportsSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<AbuseReport, 'id'>),
  }));

  const deletionRequests = deletionSnap.docs.map(
    (d) => d.data() as AccountDeletionRequest
  );

  return { queue, reports, deletionRequests };
}

export async function reviewModerationItemAsOwner(params: {
  item: ModerationQueueItem;
  action: 'dismiss_unhide' | 'keep_hidden';
  ownerUid: string;
  matchingReports: AbuseReport[];
}): Promise<void> {
  const { item, action, ownerUid, matchingReports } = params;
  const keepHidden = action === 'keep_hidden';

  const batch = writeBatch(db);
  batch.update(doc(db, 'moderationQueue', item.id), {
    hidden: keepHidden,
    reviewStatus: keepHidden ? 'reviewed' : 'dismissed',
    reviewedAt: serverTimestamp(),
    reviewedBy: ownerUid,
    updatedAt: serverTimestamp(),
  });

  if (item.targetType === 'job') {
    const jobSnap = await getDoc(doc(db, 'jobs', item.targetId));
    if (jobSnap.exists()) {
      batch.update(doc(db, 'jobs', item.targetId), {
        hidden: keepHidden,
        status: keepHidden ? 'hidden' : 'open',
        updatedAt: serverTimestamp(),
      });
    }
  } else if (item.targetType === 'user') {
    const userSnap = await getDoc(doc(db, 'users', item.targetId));
    if (userSnap.exists()) {
      batch.update(doc(db, 'users', item.targetId), {
        hidden: keepHidden,
        updatedAt: serverTimestamp(),
      });
    }
    const hiddenUserRef = doc(db, 'hiddenUsers', item.targetId);
    if (keepHidden) {
      batch.set(hiddenUserRef, {
        uid: item.targetId,
        hidden: true,
        hiddenAt: serverTimestamp(),
      });
    } else {
      const hiddenSnap = await getDoc(hiddenUserRef);
      if (hiddenSnap.exists()) {
        batch.delete(hiddenUserRef);
      }
    }
  }

  for (const rep of matchingReports) {
    if (rep.status === 'open') {
      batch.update(doc(db, 'reports', rep.id), {
        status: keepHidden ? 'reviewed' : 'dismissed',
      });
    }
  }

  await batch.commit();
}

export interface DeletionExecutionSummary {
  deletedDocs: number;
  anonymizedChats: number;
  anonymizedMessages: number;
  anonymizedRatings: number;
}

export async function processAccountDeletionAsOwner(params: {
  targetUid: string;
  ownerUid: string;
}): Promise<DeletionExecutionSummary> {
  const { targetUid, ownerUid } = params;
  let deletedDocs = 0;
  let anonymizedChats = 0;
  let anonymizedMessages = 0;
  let anonymizedRatings = 0;

  // 1. Delete user subcollections: private/info, rateLimits/jobPosts, savedJobs, archivedJobs, blockedUsers, blockedJobs
  const subDocsToDelete = [
    doc(db, 'users', targetUid, 'private', 'info'),
    doc(db, 'users', targetUid, 'rateLimits', 'jobPosts'),
    doc(db, 'hiddenUsers', targetUid),
  ];

  const [savedSnap, archivedSnap, blockedUsersSnap, blockedJobsSnap] = await Promise.all([
    getDocs(query(collection(db, 'users', targetUid, 'savedJobs'), limit(200))),
    getDocs(query(collection(db, 'users', targetUid, 'archivedJobs'), limit(200))),
    getDocs(query(collection(db, 'users', targetUid, 'blockedUsers'), limit(200))),
    getDocs(query(collection(db, 'users', targetUid, 'blockedJobs'), limit(200))),
  ]);

  const allDeleteRefs = [
    ...subDocsToDelete,
    ...savedSnap.docs.map((d) => d.ref),
    ...archivedSnap.docs.map((d) => d.ref),
    ...blockedUsersSnap.docs.map((d) => d.ref),
    ...blockedJobsSnap.docs.map((d) => d.ref),
  ];

  for (const ref of allDeleteRefs) {
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await deleteDoc(ref);
        deletedDocs += 1;
      }
    } catch {
      // Continue deleting remaining records
    }
  }

  // Delete public user profile
  const userRef = doc(db, 'users', targetUid);
  const userSnap = await getDoc(userRef);
  if (userSnap.exists()) {
    await deleteDoc(userRef);
    deletedDocs += 1;
  }

  // 2. Anonymize applications where user is worker or employer
  const [workerAppsSnap, employerAppsSnap] = await Promise.all([
    getDocs(query(collection(db, 'applications'), where('workerId', '==', targetUid), limit(100))),
    getDocs(query(collection(db, 'applications'), where('employerId', '==', targetUid), limit(100))),
  ]);

  for (const d of [...workerAppsSnap.docs, ...employerAppsSnap.docs]) {
    const data = d.data() as { workerId?: string; employerId?: string };
    const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (data.workerId === targetUid) {
      patch.workerName = 'Deleted User';
      patch.workerPhone = '';
      patch.workerNote = '';
    }
    if (data.employerId === targetUid) {
      patch.employerName = 'Deleted User';
    }
    await updateDoc(d.ref, patch);
  }

  // 3. Anonymize chats & messages authored by user
  const [workerChatsSnap, employerChatsSnap] = await Promise.all([
    getDocs(query(collection(db, 'chats'), where('workerId', '==', targetUid), limit(100))),
    getDocs(query(collection(db, 'chats'), where('employerId', '==', targetUid), limit(100))),
  ]);

  const seenChatIds = new Set<string>();
  for (const chatDoc of [...workerChatsSnap.docs, ...employerChatsSnap.docs]) {
    if (seenChatIds.has(chatDoc.id)) continue;
    seenChatIds.add(chatDoc.id);
    const data = chatDoc.data() as { workerId?: string; employerId?: string };
    const chatPatch: Record<string, unknown> = {
      lastMessage: '[Account deleted]',
      isLocked: true,
      updatedAt: serverTimestamp(),
    };
    if (data.workerId === targetUid) chatPatch.workerName = 'Deleted User';
    if (data.employerId === targetUid) chatPatch.employerName = 'Deleted User';
    await updateDoc(chatDoc.ref, chatPatch);
    anonymizedChats += 1;

    const msgsSnap = await getDocs(query(collection(db, 'chats', chatDoc.id, 'messages'), limit(200)));
    for (const msgDoc of msgsSnap.docs) {
      const msgData = msgDoc.data() as { senderId?: string };
      if (msgData.senderId === targetUid) {
        await updateDoc(msgDoc.ref, {
          senderName: 'Deleted User',
          text: '[Message removed after account deletion]',
        });
        anonymizedMessages += 1;
      }
    }
  }

  // 4. Anonymize ratings targeting the deleted user
  const ratingsForTargetSnap = await getDocs(
    query(collection(db, 'ratings'), where('rateeId', '==', targetUid), limit(50))
  );
  for (const ratingDoc of ratingsForTargetSnap.docs) {
    await updateDoc(ratingDoc.ref, {
      rateeName: 'Deleted User',
      comment: '',
    });
    anonymizedRatings += 1;
  }

  // 5. Mark deletion request completed
  const reqRef = doc(db, 'deletionRequests', targetUid);
  const reqSnap = await getDoc(reqRef);
  if (reqSnap.exists()) {
    await updateDoc(reqRef, {
      status: 'completed',
      completedAt: serverTimestamp(),
      processedBy: ownerUid,
    });
  } else {
    await setDoc(reqRef, {
      uid: targetUid,
      role: 'worker',
      status: 'completed',
      requestedAt: serverTimestamp(),
      completedAt: serverTimestamp(),
      processedBy: ownerUid,
    });
  }

  return {
    deletedDocs,
    anonymizedChats,
    anonymizedMessages,
    anonymizedRatings,
  };
}
