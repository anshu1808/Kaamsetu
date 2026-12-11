import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import { BLUEPRINT_LIMITS, JobApplication, JobPosting } from '../types';
import { sanitizeText } from '../utils/dates';

export const EMPLOYER_CANCEL_MSG_PREFIX = 'The employer cancelled this job';
export const WORKER_WITHDREW_MSG_PREFIX = 'The worker withdrew';

export async function cancelJobAtomically(params: {
  job: JobPosting;
  uid: string;
  displayName: string;
  reason?: string;
  knownApplications?: JobApplication[];
}): Promise<void> {
  const { job, uid, displayName, reason = '', knownApplications = [] } = params;
  const cleanReason = sanitizeText(reason, BLUEPRINT_LIMITS.CANCEL_REASON_MAX);
  const cleanEmployerName =
    sanitizeText(displayName || job.employerName || 'Shopkeeper', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) ||
    'Shopkeeper';

  const [appsSnap, chatsSnap] = await Promise.all([
    getDocs(query(collection(db, 'applications'), where('employerId', '==', uid), limit(250))),
    getDocs(query(collection(db, 'chats'), where('employerId', '==', uid), limit(250))),
  ]);

  const affectedAppsMap = new Map<string, JobApplication>();
  for (const app of knownApplications) {
    if (
      app.jobId === job.id &&
      (app.status === 'pending' || app.status === 'accepted')
    ) {
      affectedAppsMap.set(app.id, app);
    }
  }
  for (const d of appsSnap.docs) {
    const data = d.data() as Omit<JobApplication, 'id'>;
    if (
      data.jobId === job.id &&
      (data.status === 'pending' || data.status === 'accepted')
    ) {
      affectedAppsMap.set(d.id, { id: d.id, ...data });
    }
  }

  const existingChatsByWorker = new Map<string, string>();
  for (const d of chatsSnap.docs) {
    const data = d.data() as { jobId?: string; workerId?: string };
    if (data.jobId === job.id && data.workerId) {
      existingChatsByWorker.set(data.workerId, d.id);
    }
  }

  const affectedApps = Array.from(affectedAppsMap.values());

  // Ensure we also detect any chat thread that might exist outside the top 250 employer chats
  await Promise.all(
    affectedApps.map(async (app) => {
      if (existingChatsByWorker.has(app.workerId)) return;
      const deterministicChatId = `${job.id}_${app.workerId}`;
      const snap = await getDoc(doc(db, 'chats', deterministicChatId));
      if (snap.exists()) {
        existingChatsByWorker.set(app.workerId, deterministicChatId);
      }
    })
  );

  const sysText = cleanReason
    ? `${EMPLOYER_CANCEL_MSG_PREFIX} — ${cleanReason}`
    : EMPLOYER_CANCEL_MSG_PREFIX;
  const safeLastMsg = sanitizeText(sysText, BLUEPRINT_LIMITS.CHAT_LAST_MSG_MAX);
  const safeMsgText = sanitizeText(sysText, BLUEPRINT_LIMITS.CHAT_MSG_MAX);

  const batch = writeBatch(db);

  const jobUpdate: Record<string, unknown> = {
    status: 'cancelled',
    cancelledBy: 'employer',
    cancelledAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanReason) {
    jobUpdate.cancelReason = cleanReason;
  }
  batch.update(doc(db, 'jobs', job.id), jobUpdate);

  const messagedChatIds = new Set<string>();

  for (const app of affectedApps) {
    const appUpdate: Record<string, unknown> = {
      status: 'cancelled_by_employer',
      cancelledBy: 'employer',
      cancelledAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (cleanReason) {
      appUpdate.cancelReason = cleanReason;
    }
    batch.update(doc(db, 'applications', app.id), appUpdate);

    const existingChatId = existingChatsByWorker.get(app.workerId);
    if (existingChatId) {
      messagedChatIds.add(existingChatId);
      batch.update(doc(db, 'chats', existingChatId), {
        lastMessage: safeLastMsg,
        lastSenderId: uid,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(collection(db, 'chats', existingChatId, 'messages')), {
        senderId: uid,
        senderName: cleanEmployerName,
        text: safeMsgText,
        messageType: 'system',
        createdAt: serverTimestamp(),
      });
    } else if (app.status === 'accepted') {
      const chatId = `${job.id}_${app.workerId}`;
      messagedChatIds.add(chatId);
      batch.set(doc(db, 'chats', chatId), {
        jobId: job.id,
        jobTitle: sanitizeText(job.title, BLUEPRINT_LIMITS.JOB_TITLE_MAX),
        employerId: uid,
        employerName: cleanEmployerName,
        workerId: app.workerId,
        workerName:
          sanitizeText(app.workerName || 'Worker', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) ||
          'Worker',
        lastMessage: safeLastMsg,
        lastSenderId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(collection(db, 'chats', chatId, 'messages')), {
        senderId: uid,
        senderName: cleanEmployerName,
        text: safeMsgText,
        messageType: 'system',
        createdAt: serverTimestamp(),
      });
    }
  }

  // Also add system message to any remaining existing chats for this job (e.g. pre-application chats)
  for (const [, chatId] of existingChatsByWorker) {
    if (messagedChatIds.has(chatId)) continue;
    messagedChatIds.add(chatId);
    batch.update(doc(db, 'chats', chatId), {
      lastMessage: safeLastMsg,
      lastSenderId: uid,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'chats', chatId, 'messages')), {
      senderId: uid,
      senderName: cleanEmployerName,
      text: safeMsgText,
      messageType: 'system',
      createdAt: serverTimestamp(),
    });
  }

  await batch.commit();
}

export async function withdrawApplicationAtomically(params: {
  app: JobApplication;
  uid: string;
  displayName: string;
  reason?: string;
}): Promise<void> {
  const { app, uid, displayName, reason = '' } = params;
  const cleanReason = sanitizeText(reason, BLUEPRINT_LIMITS.CANCEL_REASON_MAX);
  const cleanWorkerName =
    sanitizeText(displayName || app.workerName || 'Worker', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) ||
    'Worker';

  const chatId = `${app.jobId}_${app.workerId}`;
  const chatSnap = await getDoc(doc(db, 'chats', chatId));

  const sysText = cleanReason
    ? `${WORKER_WITHDREW_MSG_PREFIX} — ${cleanReason}`
    : WORKER_WITHDREW_MSG_PREFIX;
  const safeLastMsg = sanitizeText(sysText, BLUEPRINT_LIMITS.CHAT_LAST_MSG_MAX);
  const safeMsgText = sanitizeText(sysText, BLUEPRINT_LIMITS.CHAT_MSG_MAX);

  const batch = writeBatch(db);

  const appUpdate: Record<string, unknown> = {
    status: 'withdrawn',
    cancelledBy: 'worker',
    cancelledAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanReason) {
    appUpdate.cancelReason = cleanReason;
  }
  batch.update(doc(db, 'applications', app.id), appUpdate);

  if (chatSnap.exists()) {
    batch.update(doc(db, 'chats', chatId), {
      lastMessage: safeLastMsg,
      lastSenderId: uid,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'chats', chatId, 'messages')), {
      senderId: uid,
      senderName: cleanWorkerName,
      text: safeMsgText,
      messageType: 'system',
      createdAt: serverTimestamp(),
    });
  } else if (app.status === 'accepted') {
    batch.set(doc(db, 'chats', chatId), {
      jobId: app.jobId,
      jobTitle: sanitizeText(app.jobTitle, BLUEPRINT_LIMITS.JOB_TITLE_MAX),
      employerId: app.employerId,
      employerName:
        sanitizeText(app.employerName || 'Shopkeeper', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) ||
        'Shopkeeper',
      workerId: app.workerId,
      workerName: cleanWorkerName,
      lastMessage: safeLastMsg,
      lastSenderId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'chats', chatId, 'messages')), {
      senderId: uid,
      senderName: cleanWorkerName,
      text: safeMsgText,
      messageType: 'system',
      createdAt: serverTimestamp(),
    });
  }

  await batch.commit();
}
