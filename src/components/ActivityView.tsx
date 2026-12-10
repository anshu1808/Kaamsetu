import { useState } from 'react';
import { deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { MessageSquare, Phone, Trash2, Check, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { TranslationDict } from '../i18n';
import { JobApplication, JobPosting, JobStatus, UserRole } from '../types';
import { formatReadableDate, formatWage } from '../utils/dates';

interface ActivityViewProps {
  role: UserRole;
  myJobs: JobPosting[];
  myApplications: JobApplication[];
  incomingApplications: JobApplication[];
  t: TranslationDict;
  onOpenChatForApplication: (app: JobApplication) => void;
  onGoToPost: () => void;
  onGoToBoard: () => void;
}

export function ActivityView({
  role,
  myJobs,
  myApplications,
  incomingApplications,
  t,
  onOpenChatForApplication,
  onGoToPost,
  onGoToBoard,
}: ActivityViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleUpdateJobStatus = async (jobId: string, nextStatus: JobStatus) => {
    setBusyId(jobId);
    const path = `jobs/${jobId}`;
    try {
      await updateDoc(doc(db, 'jobs', jobId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    setBusyId(jobId);
    const path = `jobs/${jobId}`;
    try {
      await deleteDoc(doc(db, 'jobs', jobId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateApplicationStatus = async (
    appId: string,
    status: 'accepted' | 'declined'
  ) => {
    setBusyId(appId);
    const path = `applications/${appId}`;
    try {
      await updateDoc(doc(db, 'applications', appId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setBusyId(null);
    }
  };

  const showShopperSection = role === 'shopper' || myJobs.length > 0;
  const showWorkerSection = role === 'worker' || myApplications.length > 0;

  return (
    <div className="space-y-10">
      {showShopperSection && (
        <section className="space-y-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl font-bold text-slate-900">{t.myPostedJobs}</h2>
            <button
              type="button"
              onClick={onGoToPost}
              className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap"
            >
              {t.navPostWork}
            </button>
          </div>

          {myJobs.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
              <p className="text-sm text-slate-600">{t.postJobSubtitle}</p>
              <button
                type="button"
                onClick={onGoToPost}
                className="mt-4 min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                {t.navPostWork}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {myJobs.map((job) => {
                const appsForJob = incomingApplications.filter((a) => a.jobId === job.id);
                return (
                  <div
                    key={job.id}
                    className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs text-slate-500 flex items-center gap-2">
                          <span className="font-semibold text-slate-800">
                            {job.status === 'open'
                              ? t.statusOpen
                              : job.status === 'filled'
                                ? t.statusFilled
                                : t.statusClosed}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{formatReadableDate(job.workDate)}</span>
                        </div>
                        <h3 className="mt-1 text-lg font-bold text-slate-900">{job.title}</h3>
                        <p className="text-sm text-slate-700 font-mono-num mt-0.5">
                          {formatWage(job.wageAmount)} · {t.wageTypes[job.wageType]}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={busyId === job.id}
                        onClick={() => handleDeleteJob(job.id)}
                        aria-label={t.deleteJobBtn}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {job.status !== 'closed' && (
                      <div className="flex flex-wrap gap-2">
                        {job.status === 'open' ? (
                          <button
                            type="button"
                            disabled={busyId === job.id}
                            onClick={() => handleUpdateJobStatus(job.id, 'filled')}
                            className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg"
                          >
                            {t.markFilledBtn}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === job.id}
                            onClick={() => handleUpdateJobStatus(job.id, 'open')}
                            className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg"
                          >
                            {t.markOpenBtn}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === job.id}
                          onClick={() => handleUpdateJobStatus(job.id, 'closed')}
                          className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                        >
                          {t.closeJobBtn}
                        </button>
                      </div>
                    )}

                    {/* Incoming Applicants for this job */}
                    <div className="pt-4 border-t border-slate-100 space-y-3">
                      <div className="text-xs font-semibold text-slate-700">
                        {t.incomingApplicants} ({appsForJob.length})
                      </div>
                      {appsForJob.length === 0 ? (
                        <p className="text-xs text-slate-500">No applications yet.</p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {appsForJob.map((app) => (
                            <div key={app.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <div className="text-sm font-semibold text-slate-900">
                                    {app.workerName}
                                  </div>
                                  {app.workerPhone && (
                                    <a
                                      href={`tel:${app.workerPhone.replace(/\s+/g, '')}`}
                                      className="inline-flex items-center gap-1 text-xs font-mono-num text-teal-700 hover:underline mt-0.5"
                                    >
                                      <Phone className="w-3 h-3" />
                                      <span>{app.workerPhone}</span>
                                    </a>
                                  )}
                                </div>
                                <span className="text-xs font-semibold text-slate-600">
                                  {app.status === 'accepted'
                                    ? t.acceptedBadge
                                    : app.status === 'declined'
                                      ? t.declinedBadge
                                      : t.appliedBadge}
                                </span>
                              </div>
                              {app.workerNote && (
                                <p className="text-xs text-slate-600">{app.workerNote}</p>
                              )}
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => onOpenChatForApplication(app)}
                                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                  <span>{t.chatNow}</span>
                                </button>
                                {app.status === 'pending' && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busyId === app.id}
                                      onClick={() =>
                                        handleUpdateApplicationStatus(app.id, 'accepted')
                                      }
                                      className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                      <span>{t.acceptBtn}</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyId === app.id}
                                      onClick={() =>
                                        handleUpdateApplicationStatus(app.id, 'declined')
                                      }
                                      className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                      <span>{t.declineBtn}</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {showWorkerSection && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl font-bold text-slate-900">{t.myApplications}</h2>
            <button
              type="button"
              onClick={onGoToBoard}
              className="min-h-[44px] px-4 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg whitespace-nowrap"
            >
              {t.navWorkBoard}
            </button>
          </div>

          {myApplications.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
              <p className="text-sm text-slate-600">{t.noJobsSub}</p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {myApplications.map((app) => (
                <div
                  key={app.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-xs text-slate-500 flex items-center gap-2">
                      <span>{app.employerName}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          app.status === 'accepted'
                            ? 'text-emerald-700'
                            : app.status === 'declined'
                              ? 'text-slate-500'
                              : 'text-amber-700'
                        }`}
                      >
                        {app.status === 'accepted'
                          ? t.acceptedBadge
                          : app.status === 'declined'
                            ? t.declinedBadge
                            : t.appliedBadge}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">{app.jobTitle}</h3>
                    {app.workerNote && (
                      <p className="text-xs text-slate-600 mt-1">{app.workerNote}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenChatForApplication(app)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>{t.chatNow}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
