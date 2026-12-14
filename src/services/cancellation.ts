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

export const MAX_OPS_PER_BATCH = 440; // Strictly under Firestore's 500-write batch limit (< 450)
const SAFE_RULE_LOOKUP_UNIT_BATCH = 4; // Fallback sub-batch size when >20 distinct rule lookups occur

export class PartialCancellationError extends Error {
  readonly completedApps: number;
  readonly totalApps: number;
  readonly jobCancelled: boolean;

  constructor(
    message: string,
    params: { completedApps: number; totalApps: number; jobCancelled: boolean }
  ) {
    super(message);
    this.name = 'PartialCancellationError';
    this.completedApps = params.completedApps;
    this.totalApps = params.totalApps;
    this.jobCancelled = params.jobCancelled;
  }
}

export interface CancelJobResult {
  totalApps: number;
  completedApps: number;
  chunksCommitted: number;
  jobCancelled: boolean;
}

interface ApplicantCancelUnit {
  app: JobApplication;
  existingChatId: string | null;
  createChatIfAccepted: boolean;
  opCount: number;
}

function addApplicantUnitToBatch(
  batch: ReturnType<typeof writeBatch>,
  params: {
    unit: ApplicantCancelUnit;
    job: JobPosting;
    uid: string;
    cleanEmployerName: string;
    cleanReason: string;
    safeLastMsg: string;
    safeMsgText: string;
  }
) {
  const { unit, job, uid, cleanEmployerName, cleanReason, safeLastMsg, safeMsgText } = params;
  const { app, existingChatId, createChatIfAccepted } = unit;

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

  if (existingChatId) {
    batch.update(doc(db, 'chats', existingChatId), {
      lastMessage: safeLastMsg,
      lastSenderId: uid,
      isLocked: true,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'chats', existingChatId, 'messages')), {
      senderId: uid,
      senderName: cleanEmployerName,
      text: safeMsgText,
      messageType: 'system',
      createdAt: serverTimestamp(),
    });
  } else if (createChatIfAccepted) {
    const chatId = `${job.id}_${app.workerId}`;
    batch.set(doc(db, 'chats', chatId), {
      jobId: job.id,
      jobTitle: sanitizeText(job.title, BLUEPRINT_LIMITS.JOB_TITLE_MAX),
      employerId: uid,
      employerName: cleanEmployerName,
      workerId: app.workerId,
      workerName:
        sanitizeText(app.workerName || 'Worker', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Worker',
      lastMessage: safeLastMsg,
      lastSenderId: uid,
      isLocked: true,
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

function isBatchRuleLookupLimitError(err: unknown): boolean {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    code === 'permission-denied' ||
    msg.includes('permission-denied') ||
    msg.includes('evaluation') ||
    msg.includes('maximum')
  );
}

export async function cancelJobAtomically(params: {
  job: JobPosting;
  uid: string;
  displayName: string;
  reason?: string;
  knownApplications?: JobApplication[];
}): Promise<CancelJobResult> {
  const { job, uid, displayName, reason = '', knownApplications = [] } = params;

  const [liveJobSnap, appsSnap, chatsSnap] = await Promise.all([
    getDoc(doc(db, 'jobs', job.id)),
    getDocs(query(collection(db, 'applications'), where('employerId', '==', uid), limit(1000))),
    getDocs(query(collection(db, 'chats'), where('employerId', '==', uid), limit(1000))),
  ]);

  const liveJobData = liveJobSnap.exists()
    ? (liveJobSnap.data() as { status?: string; cancelReason?: string })
    : null;
  const jobAlreadyCancelled = liveJobData?.status === 'cancelled';
  const cleanReason = sanitizeText(
    reason || liveJobData?.cancelReason || job.cancelReason || '',
    BLUEPRINT_LIMITS.CANCEL_REASON_MAX
  );
  const cleanEmployerName =
    sanitizeText(displayName || job.employerName || 'Shopkeeper', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) ||
    'Shopkeeper';

  const affectedAppsMap = new Map<string, JobApplication>();
  for (const app of knownApplications) {
    if (app.jobId === job.id && (app.status === 'pending' || app.status === 'accepted')) {
      affectedAppsMap.set(app.id, app);
    }
  }
  for (const d of appsSnap.docs) {
    const data = d.data() as Omit<JobApplication, 'id'>;
    if (data.jobId === job.id) {
      if (data.status === 'pending' || data.status === 'accepted') {
        affectedAppsMap.set(d.id, { id: d.id, ...data });
      } else {
        // Fresh server status takes precedence over stale client snapshot
        affectedAppsMap.delete(d.id);
      }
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

  // Check deterministic chat threads in case employer has > 1000 total chats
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

  const units: ApplicantCancelUnit[] = affectedApps.map((app) => {
    const existingChatId = existingChatsByWorker.get(app.workerId) || null;
    const createChatIfAccepted = !existingChatId && app.status === 'accepted';
    const opCount = existingChatId || createChatIfAccepted ? 3 : 1;
    return { app, existingChatId, createChatIfAccepted, opCount };
  });

  // Build chunks strictly under 450 operations; Chunk 0 includes job update if needed
  const chunks: { includeJobUpdate: boolean; units: ApplicantCancelUnit[] }[] = [];
  let currentUnits: ApplicantCancelUnit[] = [];
  let includeJobInCurrent = !jobAlreadyCancelled;
  let currentOps = includeJobInCurrent ? 1 : 0;

  for (const unit of units) {
    if (currentOps + unit.opCount > MAX_OPS_PER_BATCH && (currentUnits.length > 0 || includeJobInCurrent)) {
      chunks.push({ includeJobUpdate: includeJobInCurrent, units: currentUnits });
      currentUnits = [];
      includeJobInCurrent = false;
      currentOps = 0;
    }
    currentUnits.push(unit);
    currentOps += unit.opCount;
  }

  if (includeJobInCurrent || currentUnits.length > 0) {
    chunks.push({ includeJobUpdate: includeJobInCurrent, units: currentUnits });
  }

  const buildJobUpdatePayload = () => {
    const payload: Record<string, unknown> = {
      status: 'cancelled',
      cancelledBy: 'employer',
      cancelledAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (cleanReason) {
      payload.cancelReason = cleanReason;
    }
    return payload;
  };

  let completedApps = 0;
  let chunksCommitted = 0;
  let jobMarkedCancelled = jobAlreadyCancelled;

  for (const chunk of chunks) {
    const batch = writeBatch(db);
    if (chunk.includeJobUpdate && !jobMarkedCancelled) {
      batch.update(doc(db, 'jobs', job.id), buildJobUpdatePayload());
    }
    for (const unit of chunk.units) {
      addApplicantUnitToBatch(batch, {
        unit,
        job,
        uid,
        cleanEmployerName,
        cleanReason,
        safeLastMsg,
        safeMsgText,
      });
    }

    try {
      await batch.commit();
      if (chunk.includeJobUpdate) {
        jobMarkedCancelled = true;
      }
      completedApps += chunk.units.length;
      chunksCommitted += 1;
    } catch (err: unknown) {
      // If a multi-applicant chunk hit Firestore's 20-lookup per-batch rule ceiling,
      // split that chunk into rule-safe sub-batches of 4 applicants while keeping job update in the first.
      if (chunk.units.length > SAFE_RULE_LOOKUP_UNIT_BATCH && isBatchRuleLookupLimitError(err)) {
        for (let offset = 0; offset < chunk.units.length; offset += SAFE_RULE_LOOKUP_UNIT_BATCH) {
          const slice = chunk.units.slice(offset, offset + SAFE_RULE_LOOKUP_UNIT_BATCH);
          const subBatch = writeBatch(db);
          const needsJobHere = offset === 0 && chunk.includeJobUpdate && !jobMarkedCancelled;
          if (needsJobHere) {
            subBatch.update(doc(db, 'jobs', job.id), buildJobUpdatePayload());
          }
          for (const unit of slice) {
            addApplicantUnitToBatch(subBatch, {
              unit,
              job,
              uid,
              cleanEmployerName,
              cleanReason,
              safeLastMsg,
              safeMsgText,
            });
          }
          try {
            await subBatch.commit();
            if (needsJobHere) {
              jobMarkedCancelled = true;
            }
            completedApps += slice.length;
            chunksCommitted += 1;
          } catch (subErr: unknown) {
            throw new PartialCancellationError(
              subErr instanceof Error ? subErr.message : String(subErr),
              {
                completedApps,
                totalApps: affectedApps.length,
                jobCancelled: jobMarkedCancelled,
              }
            );
          }
        }
      } else {
        throw new PartialCancellationError(
          err instanceof Error ? err.message : String(err),
          {
            completedApps,
            totalApps: affectedApps.length,
            jobCancelled: jobMarkedCancelled,
          }
        );
      }
    }
  }

  return {
    totalApps: affectedApps.length,
    completedApps,
    chunksCommitted,
    jobCancelled: jobMarkedCancelled,
  };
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
      isLocked: true,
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
      isLocked: true,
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
