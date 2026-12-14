/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'kaamsetu-rules-test';
const OWNER_EMAIL = 'anshu.accent@gmail.com';

let testEnv: RulesTestEnvironment;

function verifiedAuth(uid: string, extra: Record<string, unknown> = {}) {
  return testEnv.authenticatedContext(uid, {
    email_verified: true,
    ...extra,
  });
}

function ownerAuth() {
  return testEnv.authenticatedContext('owner_admin_uid', {
    email: OWNER_EMAIL,
    email_verified: true,
  });
}

describe('KaamSetu firestore.rules unit tests', () => {
  beforeAll(async () => {
    const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules,
        host: process.env.FIRESTORE_EMULATOR_HOST?.split(':')[0] || '127.0.0.1',
        port: Number(process.env.FIRESTORE_EMULATOR_HOST?.split(':')[1] || 8080),
      },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
  });

  afterAll(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
  });

  it('rejects spoofed system chat messages while application is still active', async () => {
    const now = Timestamp.now();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'jobs', 'job1'), {
        employerId: 'shop1',
        employerName: 'Sharma Kirana',
        shopName: 'Sharma Kirana',
        title: 'Store Helper',
        description: 'Unload cartons and arrange shelves.',
        category: 'shop_helper',
        wageAmount: 600,
        wageType: 'daily',
        scheduleType: 'today',
        workDate: '2026-01-15',
        shiftHours: '9 AM - 6 PM',
        city: 'Jaipur',
        area: 'MI Road',
        lat: 26.9124,
        lng: 75.7873,
        geohash: 'tsj4e9r',
        locationLabel: 'MI Road, Jaipur',
        workersNeeded: 2,
        showPhone: true,
        contactPhone: '',
        status: 'open',
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(db, 'applications', 'job1_worker1'), {
        jobId: 'job1',
        jobTitle: 'Store Helper',
        employerId: 'shop1',
        employerName: 'Sharma Kirana',
        workerId: 'worker1',
        workerName: 'Ravi Kumar',
        workerPhone: '+919999999991',
        workerNote: 'Available today',
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(db, 'chats', 'job1_worker1'), {
        jobId: 'job1',
        jobTitle: 'Store Helper',
        employerId: 'shop1',
        employerName: 'Sharma Kirana',
        workerId: 'worker1',
        workerName: 'Ravi Kumar',
        lastMessage: 'Hello',
        lastSenderId: 'worker1',
        isLocked: false,
        createdAt: now,
        updatedAt: now,
      });
    });

    const workerDb = verifiedAuth('worker1').firestore();
    const shopDb = verifiedAuth('shop1').firestore();

    // Spoofed system messageType rejected
    await assertFails(
      setDoc(doc(workerDb, 'chats', 'job1_worker1', 'messages', 'msg_spoof_1'), {
        senderId: 'worker1',
        senderName: 'Ravi Kumar',
        text: 'The worker withdrew',
        messageType: 'system',
        createdAt: serverTimestamp(),
      })
    );

    // Spoofed system-prefixed plain text message rejected
    await assertFails(
      setDoc(doc(shopDb, 'chats', 'job1_worker1', 'messages', 'msg_spoof_2'), {
        senderId: 'shop1',
        senderName: 'Sharma Kirana',
        text: 'The employer cancelled this job: fake notice',
        messageType: 'text',
        createdAt: serverTimestamp(),
      })
    );
  });

  it('locks chat after cancellation and allows atomic system cancel message', async () => {
    const now = Timestamp.now();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'jobs', 'job1'), {
        employerId: 'shop1',
        employerName: 'Sharma Kirana',
        shopName: 'Sharma Kirana',
        title: 'Store Helper',
        description: 'Unload cartons and arrange shelves.',
        category: 'shop_helper',
        wageAmount: 600,
        wageType: 'daily',
        scheduleType: 'today',
        workDate: '2026-01-15',
        shiftHours: '9 AM - 6 PM',
        city: 'Jaipur',
        area: 'MI Road',
        lat: 26.9124,
        lng: 75.7873,
        geohash: 'tsj4e9r',
        locationLabel: 'MI Road, Jaipur',
        workersNeeded: 2,
        showPhone: true,
        contactPhone: '',
        status: 'open',
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(db, 'applications', 'job1_worker1'), {
        jobId: 'job1',
        jobTitle: 'Store Helper',
        employerId: 'shop1',
        employerName: 'Sharma Kirana',
        workerId: 'worker1',
        workerName: 'Ravi Kumar',
        workerPhone: '+919999999991',
        workerNote: 'Available today',
        status: 'accepted',
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(db, 'chats', 'job1_worker1'), {
        jobId: 'job1',
        jobTitle: 'Store Helper',
        employerId: 'shop1',
        employerName: 'Sharma Kirana',
        workerId: 'worker1',
        workerName: 'Ravi Kumar',
        lastMessage: 'See you at 9 AM',
        lastSenderId: 'worker1',
        isLocked: false,
        createdAt: now,
        updatedAt: now,
      });
    });

    const shopDb = verifiedAuth('shop1').firestore();
    const workerDb = verifiedAuth('worker1').firestore();

    // Atomic job cancellation + application update + chat lock + system notice succeeds
    const cancelBatch = writeBatch(shopDb);
    cancelBatch.update(doc(shopDb, 'jobs', 'job1'), {
      status: 'cancelled',
      cancelReason: 'Shop closed',
      cancelledBy: 'employer',
      cancelledAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    cancelBatch.update(doc(shopDb, 'applications', 'job1_worker1'), {
      status: 'cancelled_by_employer',
      cancelReason: 'Shop closed',
      cancelledBy: 'employer',
      cancelledAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    cancelBatch.update(doc(shopDb, 'chats', 'job1_worker1'), {
      lastMessage: 'The employer cancelled this job: Shop closed',
      lastSenderId: 'shop1',
      isLocked: true,
      updatedAt: serverTimestamp(),
    });
    cancelBatch.set(doc(shopDb, 'chats', 'job1_worker1', 'messages', 'sys_cancel_1'), {
      senderId: 'shop1',
      senderName: 'Sharma Kirana',
      text: 'The employer cancelled this job: Shop closed',
      messageType: 'system',
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(cancelBatch.commit());

    // Normal messages & non-system thread updates fail after chat lock
    await assertFails(
      setDoc(doc(workerDb, 'chats', 'job1_worker1', 'messages', 'msg_after_lock'), {
        senderId: 'worker1',
        senderName: 'Ravi Kumar',
        text: 'Can I still come?',
        messageType: 'text',
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(workerDb, 'chats', 'job1_worker1'), {
        lastMessage: 'Unlock attempt',
        lastSenderId: 'worker1',
        isLocked: false,
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('rejects ratings before Mark Work Done (closed) and before the work date passes', async () => {
    const now = Timestamp.now();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'jobs', 'job_filled'), {
        employerId: 'shop1',
        employerName: 'Sharma Kirana',
        shopName: 'Sharma Kirana',
        title: 'Store Helper',
        description: 'Unload cartons and arrange shelves.',
        category: 'shop_helper',
        wageAmount: 600,
        wageType: 'daily',
        scheduleType: 'specific_date',
        workDate: '2020-01-10',
        shiftHours: '9 AM - 6 PM',
        city: 'Jaipur',
        area: 'MI Road',
        lat: 26.9124,
        lng: 75.7873,
        geohash: 'tsj4e9r',
        locationLabel: 'MI Road, Jaipur',
        workersNeeded: 1,
        showPhone: true,
        contactPhone: '',
        status: 'filled',
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(db, 'applications', 'job_filled_worker1'), {
        jobId: 'job_filled',
        jobTitle: 'Store Helper',
        employerId: 'shop1',
        employerName: 'Sharma Kirana',
        workerId: 'worker1',
        workerName: 'Ravi Kumar',
        workerPhone: '+919999999991',
        workerNote: 'Ready',
        status: 'accepted',
        createdAt: now,
        updatedAt: now,
      });

      await setDoc(doc(db, 'jobs', 'job_future'), {
        employerId: 'shop1',
        employerName: 'Sharma Kirana',
        shopName: 'Sharma Kirana',
        title: 'Future Event Helper',
        description: 'Assist at upcoming festival stall.',
        category: 'festival_staff',
        wageAmount: 800,
        wageType: 'festival',
        scheduleType: 'specific_date',
        workDate: '2099-12-31',
        shiftHours: '10 AM - 7 PM',
        city: 'Jaipur',
        area: 'MI Road',
        lat: 26.9124,
        lng: 75.7873,
        geohash: 'tsj4e9r',
        locationLabel: 'MI Road, Jaipur',
        workersNeeded: 1,
        showPhone: true,
        contactPhone: '',
        status: 'closed',
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(db, 'applications', 'job_future_worker1'), {
        jobId: 'job_future',
        jobTitle: 'Future Event Helper',
        employerId: 'shop1',
        employerName: 'Sharma Kirana',
        workerId: 'worker1',
        workerName: 'Ravi Kumar',
        workerPhone: '+919999999991',
        workerNote: 'Ready',
        status: 'accepted',
        createdAt: now,
        updatedAt: now,
      });

      await setDoc(doc(db, 'jobs', 'job_done'), {
        employerId: 'shop1',
        employerName: 'Sharma Kirana',
        shopName: 'Sharma Kirana',
        title: 'Completed Helper',
        description: 'Unload cartons and arrange shelves.',
        category: 'shop_helper',
        wageAmount: 650,
        wageType: 'daily',
        scheduleType: 'specific_date',
        workDate: '2020-01-10',
        shiftHours: '9 AM - 6 PM',
        city: 'Jaipur',
        area: 'MI Road',
        lat: 26.9124,
        lng: 75.7873,
        geohash: 'tsj4e9r',
        locationLabel: 'MI Road, Jaipur',
        workersNeeded: 1,
        showPhone: true,
        contactPhone: '',
        status: 'closed',
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(db, 'applications', 'job_done_worker1'), {
        jobId: 'job_done',
        jobTitle: 'Completed Helper',
        employerId: 'shop1',
        employerName: 'Sharma Kirana',
        workerId: 'worker1',
        workerName: 'Ravi Kumar',
        workerPhone: '+919999999991',
        workerNote: 'Ready',
        status: 'accepted',
        createdAt: now,
        updatedAt: now,
      });
    });

    const workerDb = verifiedAuth('worker1').firestore();

    // 1. Rejected when job status is still 'filled' (Mark Work Done not clicked)
    await assertFails(
      setDoc(doc(workerDb, 'ratings', 'job_filled_worker1_shop1'), {
        jobId: 'job_filled',
        jobTitle: 'Store Helper',
        applicationId: 'job_filled_worker1',
        raterId: 'worker1',
        raterRole: 'worker',
        rateeId: 'shop1',
        rateeName: 'Sharma Kirana',
        rateeRole: 'shopper',
        stars: 5,
        tags: ['on_time_pay'],
        createdAt: serverTimestamp(),
      })
    );

    // 2. Rejected when job is 'closed' but workDate is still in the future
    await assertFails(
      setDoc(doc(workerDb, 'ratings', 'job_future_worker1_shop1'), {
        jobId: 'job_future',
        jobTitle: 'Future Event Helper',
        applicationId: 'job_future_worker1',
        raterId: 'worker1',
        raterRole: 'worker',
        rateeId: 'shop1',
        rateeName: 'Sharma Kirana',
        rateeRole: 'shopper',
        stars: 5,
        tags: ['respectful'],
        createdAt: serverTimestamp(),
      })
    );

    // 3. Rejected when raterName is included (anonymous ratings only)
    await assertFails(
      setDoc(doc(workerDb, 'ratings', 'job_done_worker1_shop1'), {
        jobId: 'job_done',
        jobTitle: 'Completed Helper',
        applicationId: 'job_done_worker1',
        raterId: 'worker1',
        raterName: 'Ravi Kumar',
        raterRole: 'worker',
        rateeId: 'shop1',
        rateeName: 'Sharma Kirana',
        rateeRole: 'shopper',
        stars: 5,
        tags: ['on_time_pay'],
        createdAt: serverTimestamp(),
      })
    );

    // 4. Succeeds when closed, workDate passed, and raterName omitted
    await assertSucceeds(
      setDoc(doc(workerDb, 'ratings', 'job_done_worker1_shop1'), {
        jobId: 'job_done',
        jobTitle: 'Completed Helper',
        applicationId: 'job_done_worker1',
        raterId: 'worker1',
        raterRole: 'worker',
        rateeId: 'shop1',
        rateeName: 'Sharma Kirana',
        rateeRole: 'shopper',
        stars: 5,
        tags: ['on_time_pay', 'respectful'],
        createdAt: serverTimestamp(),
      })
    );

    // 5. Public listing filtered by rateeId within limit <= 50 succeeds; limit > 50 fails
    const guestDb = testEnv.unauthenticatedContext().firestore();
    await assertSucceeds(
      getDocs(query(collection(guestDb, 'ratings'), where('rateeId', '==', 'shop1'), limit(50)))
    );
    await assertFails(
      getDocs(query(collection(guestDb, 'ratings'), where('rateeId', '==', 'shop1'), limit(100)))
    );
  });

  it('allows legacy user profile updates without requiring new onboarding/consent fields and blocks self-unhiding', async () => {
    const now = Timestamp.now();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      // Legacy user doc created before DPDP consent, area, skills, and hidden fields
      await setDoc(doc(db, 'users', 'old_user_1'), {
        uid: 'old_user_1',
        displayName: 'Old User',
        role: 'worker',
        city: 'Pune',
        preferredLanguage: 'en',
        updatedAt: now,
      });
    });

    const oldUserDb = verifiedAuth('old_user_1').firestore();

    await assertSucceeds(
      updateDoc(doc(oldUserDb, 'users', 'old_user_1'), {
        city: 'Nashik',
        updatedAt: serverTimestamp(),
      })
    );

    await assertFails(
      updateDoc(doc(oldUserDb, 'users', 'old_user_1'), {
        hidden: false,
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('rejects self-reports for both user and job targets, enforces 3-report auto-hide, and restricts moderation/deletion cleanup to owner', async () => {
    const now = Timestamp.now();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'users', 'shop1'), {
        uid: 'shop1',
        displayName: 'Shop One',
        role: 'shopper',
        city: 'Delhi',
        preferredLanguage: 'en',
        updatedAt: now,
      });
      await setDoc(doc(db, 'users', 'worker1'), {
        uid: 'worker1',
        displayName: 'Worker One',
        role: 'worker',
        city: 'Delhi',
        preferredLanguage: 'en',
        updatedAt: now,
      });
      await setDoc(doc(db, 'jobs', 'job1'), {
        employerId: 'shop1',
        employerName: 'Shop One',
        shopName: 'Shop One Store',
        title: 'Store Helper',
        description: 'Daily packing and cleaning help.',
        category: 'shop_helper',
        wageAmount: 550,
        wageType: 'daily',
        scheduleType: 'today',
        workDate: '2026-01-15',
        shiftHours: '9 AM - 6 PM',
        city: 'Delhi',
        area: 'Karol Bagh',
        lat: 28.6514,
        lng: 77.1907,
        geohash: 'ttnfv5r',
        locationLabel: 'Karol Bagh, Delhi',
        workersNeeded: 1,
        showPhone: true,
        contactPhone: '',
        status: 'open',
        createdAt: now,
        updatedAt: now,
      });
    });

    const shopDb = verifiedAuth('shop1').firestore();
    const w1Db = verifiedAuth('worker1').firestore();
    const w2Db = verifiedAuth('worker2').firestore();
    const w3Db = verifiedAuth('worker3').firestore();

    // Self-report on user rejected
    await assertFails(
      setDoc(doc(w1Db, 'reports', 'user_worker1_worker1'), {
        reporterId: 'worker1',
        targetType: 'user',
        targetId: 'worker1',
        reportedUserId: 'worker1',
        reason: 'spam',
        status: 'open',
        createdAt: serverTimestamp(),
      })
    );

    // Self-report on own job rejected
    await assertFails(
      setDoc(doc(shopDb, 'reports', 'job_job1_shop1'), {
        reporterId: 'shop1',
        targetType: 'job',
        targetId: 'job1',
        targetJobId: 'job1',
        reason: 'spam',
        status: 'open',
        createdAt: serverTimestamp(),
      })
    );

    // Premature hide on 1st report rejected
    const badBatch = writeBatch(w1Db);
    badBatch.set(doc(w1Db, 'reports', 'job_job1_worker1'), {
      reporterId: 'worker1',
      targetType: 'job',
      targetId: 'job1',
      targetJobId: 'job1',
      reportedUserId: 'shop1',
      reason: 'fake_job',
      status: 'open',
      createdAt: serverTimestamp(),
    });
    badBatch.set(doc(w1Db, 'moderationQueue', 'job_job1'), {
      targetType: 'job',
      targetId: 'job1',
      targetTitle: 'Store Helper',
      targetOwnerId: 'shop1',
      reportCount: 1,
      hidden: false,
      reviewStatus: 'pending',
      lastReason: 'fake_job',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    badBatch.update(doc(w1Db, 'jobs', 'job1'), {
      hidden: true,
      status: 'hidden',
      updatedAt: serverTimestamp(),
    });
    await assertFails(badBatch.commit());

    // Valid reports 1, 2, and 3 (3rd report atomically auto-hides the job)
    const b1 = writeBatch(w1Db);
    b1.set(doc(w1Db, 'reports', 'job_job1_worker1'), {
      reporterId: 'worker1',
      targetType: 'job',
      targetId: 'job1',
      targetJobId: 'job1',
      reportedUserId: 'shop1',
      reason: 'fake_job',
      status: 'open',
      createdAt: serverTimestamp(),
    });
    b1.set(doc(w1Db, 'moderationQueue', 'job_job1'), {
      targetType: 'job',
      targetId: 'job1',
      targetTitle: 'Store Helper',
      targetOwnerId: 'shop1',
      reportCount: 1,
      hidden: false,
      reviewStatus: 'pending',
      lastReason: 'fake_job',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(b1.commit());

    const b2 = writeBatch(w2Db);
    b2.set(doc(w2Db, 'reports', 'job_job1_worker2'), {
      reporterId: 'worker2',
      targetType: 'job',
      targetId: 'job1',
      targetJobId: 'job1',
      reportedUserId: 'shop1',
      reason: 'advance_fee_scam',
      status: 'open',
      createdAt: serverTimestamp(),
    });
    b2.update(doc(w2Db, 'moderationQueue', 'job_job1'), {
      targetTitle: 'Store Helper',
      targetOwnerId: 'shop1',
      reportCount: 2,
      hidden: false,
      reviewStatus: 'pending',
      lastReason: 'advance_fee_scam',
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(b2.commit());

    const b3 = writeBatch(w3Db);
    b3.set(doc(w3Db, 'reports', 'job_job1_worker3'), {
      reporterId: 'worker3',
      targetType: 'job',
      targetId: 'job1',
      targetJobId: 'job1',
      reportedUserId: 'shop1',
      reason: 'spam',
      status: 'open',
      createdAt: serverTimestamp(),
    });
    b3.update(doc(w3Db, 'moderationQueue', 'job_job1'), {
      targetTitle: 'Store Helper',
      targetOwnerId: 'shop1',
      reportCount: 3,
      hidden: true,
      reviewStatus: 'auto_hidden',
      lastReason: 'spam',
      updatedAt: serverTimestamp(),
    });
    b3.update(doc(w3Db, 'jobs', 'job1'), {
      hidden: true,
      status: 'hidden',
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(b3.commit());

    // Non-owner cannot list moderationQueue or delete another user's profile
    await assertFails(getDocs(query(collection(w1Db, 'moderationQueue'), limit(20))));
    await assertFails(deleteDoc(doc(w1Db, 'users', 'shop1')));

    // Owner can review & delete user profile for DPDP deletion
    const adminDb = ownerAuth().firestore();
    await assertSucceeds(getDocs(query(collection(adminDb, 'moderationQueue'), limit(20))));
    await assertSucceeds(deleteDoc(doc(adminDb, 'users', 'worker1')));
  });
});
