import { useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { ArrowLeft, Ban, Flag, MessageSquare, Send } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { TranslationDict } from '../i18n';
import {
  EMPLOYER_CANCEL_MSG_PREFIX,
  WORKER_WITHDREW_MSG_PREFIX,
} from '../services/cancellation';
import {
  BLUEPRINT_LIMITS,
  ChatMessage,
  ChatThread,
  JobApplication,
  JobPosting,
  LanguageCode,
} from '../types';
import { sanitizeText } from '../utils/dates';
import { VoiceMicButton } from './VoiceMicButton';

interface ChatViewProps {
  uid: string;
  displayName: string;
  language?: LanguageCode;
  threads: ChatThread[];
  activeChatId: string | null;
  myApplications?: JobApplication[];
  incomingApplications?: JobApplication[];
  myJobs?: JobPosting[];
  t: TranslationDict;
  onSelectChat: (chatId: string | null) => void;
  onReportUser?: (target: {
    userId: string;
    userName: string;
    jobId: string;
    jobTitle: string;
  }) => void;
}

function formatLocalizedSystemText(text: string, t: TranslationDict): string {
  if (text.startsWith(EMPLOYER_CANCEL_MSG_PREFIX)) {
    const suffix = text.slice(EMPLOYER_CANCEL_MSG_PREFIX.length);
    return `${t.systemMsgEmployerCancelled}${suffix}`;
  }
  if (text.startsWith(WORKER_WITHDREW_MSG_PREFIX)) {
    const suffix = text.slice(WORKER_WITHDREW_MSG_PREFIX.length);
    return `${t.systemMsgWorkerWithdrew}${suffix}`;
  }
  return text;
}

export function ChatView({
  uid,
  displayName,
  language = 'en',
  threads,
  activeChatId,
  myApplications = [],
  incomingApplications = [],
  myJobs = [],
  t,
  onSelectChat,
  onReportUser,
}: ChatViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [voiceNoteError, setVoiceNoteError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeThread = threads.find((th) => th.id === activeChatId) || null;

  const relatedApp = activeThread
    ? [...myApplications, ...incomingApplications].find(
        (a) => a.jobId === activeThread.jobId && a.workerId === activeThread.workerId
      )
    : undefined;
  const relatedJob = activeThread
    ? myJobs.find((j) => j.id === activeThread.jobId)
    : undefined;

  const isDeclinedLock = relatedApp?.status === 'declined';
  const isCancelledLock =
    Boolean(activeThread?.isLocked) ||
    relatedApp?.status === 'cancelled_by_employer' ||
    relatedApp?.status === 'withdrawn' ||
    relatedJob?.status === 'cancelled' ||
    relatedJob?.status === 'closed';
  const isChatLocked = isCancelledLock || isDeclinedLock;

  useEffect(() => {
    if (!activeChatId) {
      setMessages([]);
      return;
    }

    const msgPath = `chats/${activeChatId}/messages`;
    const q = query(
      collection(db, 'chats', activeChatId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const items: ChatMessage[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ChatMessage, 'id'>),
        }));
        setMessages(items);
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, msgPath);
      }
    );

    return unsubscribe;
  }, [activeChatId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || isChatLocked) return;
    const text = sanitizeText(draft, BLUEPRINT_LIMITS.CHAT_MSG_MAX);
    if (!text) return;

    setSending(true);
    setDraft('');
    const msgPath = `chats/${activeThread.id}/messages`;
    const threadPath = `chats/${activeThread.id}`;

    try {
      await addDoc(collection(db, 'chats', activeThread.id, 'messages'), {
        senderId: uid,
        senderName: sanitizeText(displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
        text,
        messageType: 'text',
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, msgPath);
    }

    try {
      await updateDoc(doc(db, 'chats', activeThread.id), {
        lastMessage: sanitizeText(text, BLUEPRINT_LIMITS.CHAT_LAST_MSG_MAX),
        lastSenderId: uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, threadPath);
    } finally {
      setSending(false);
    }
  };

  if (threads.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-xl mx-auto">
        <MessageSquare className="w-8 h-8 text-slate-400 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900">{t.noChatsYet}</h2>
        <p className="text-sm text-slate-600 mt-1">{t.noChatsSub}</p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[540px] max-h-[75vh]">
      {/* Threads List */}
      <aside
        className={`md:col-span-4 border-r border-slate-200 overflow-y-auto ${
          activeThread ? 'hidden md:block' : 'block'
        }`}
      >
        <div className="px-4 py-3 border-b border-slate-100 text-xs font-semibold text-slate-500">
          {t.navMessages} ({threads.length})
        </div>
        <div className="divide-y divide-slate-100">
          {threads.map((thread) => {
            const partnerName =
              thread.workerId === uid ? thread.employerName : thread.workerName;
            const isSelected = thread.id === activeChatId;
            return (
              <button
                key={thread.id}
                type="button"
                onClick={() => onSelectChat(thread.id)}
                className={`w-full text-left px-4 py-3.5 transition-colors min-h-[60px] ${
                  isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 truncate">
                    {partnerName}
                  </span>
                </div>
                <div className="text-xs font-medium text-teal-800 truncate mt-0.5">
                  {thread.jobTitle}
                </div>
                {thread.lastMessage && (
                  <p className="text-xs text-slate-500 truncate mt-1">
                    {formatLocalizedSystemText(thread.lastMessage, t)}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </aside>

      {/* Active Conversation */}
      <div
        className={`md:col-span-8 flex flex-col ${
          activeThread ? 'flex' : 'hidden md:flex'
        }`}
      >
        {!activeThread ? (
          <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
            {t.selectChatPrompt}
          </div>
        ) : (
          <>
            <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => onSelectChat(null)}
                  aria-label="Back to chats"
                  className="md:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {activeThread.workerId === uid
                      ? activeThread.employerName
                      : activeThread.workerName}
                  </div>
                  <div className="text-xs text-slate-500 truncate">{activeThread.jobTitle}</div>
                </div>
              </div>
              {onReportUser && (
                <button
                  type="button"
                  onClick={() => {
                    const partnerId =
                      activeThread.workerId === uid
                        ? activeThread.employerId
                        : activeThread.workerId;
                    const partnerName =
                      activeThread.workerId === uid
                        ? activeThread.employerName
                        : activeThread.workerName;
                    onReportUser({
                      userId: partnerId,
                      userName: partnerName,
                      jobId: activeThread.jobId,
                      jobTitle: activeThread.jobTitle,
                    });
                  }}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg whitespace-nowrap shrink-0"
                >
                  <Flag className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.reportBtn} / {t.blockBtn}</span>
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 bg-slate-50/60">
              {messages.map((msg) => {
                const isSystem =
                  msg.messageType === 'system' ||
                  msg.text.startsWith(EMPLOYER_CANCEL_MSG_PREFIX) ||
                  msg.text.startsWith(WORKER_WITHDREW_MSG_PREFIX);
                if (isSystem) {
                  return (
                    <div key={msg.id} className="flex justify-center my-1">
                      <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-800 text-center max-w-[90%]">
                        <Ban className="w-3.5 h-3.5 shrink-0 text-red-700" />
                        <span>{formatLocalizedSystemText(msg.text, t)}</span>
                      </div>
                    </div>
                  );
                }

                const mine = msg.senderId === uid;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[82%] sm:max-w-[70%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                        mine
                          ? 'bg-teal-700 text-white rounded-br-sm'
                          : 'bg-white border border-slate-200 text-slate-900 rounded-bl-sm'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <div className="border-t border-slate-200 bg-white">
              {isChatLocked ? (
                <div className="p-3.5 sm:p-4 bg-red-50/70 text-xs font-medium text-red-800 flex items-center justify-center gap-2 text-center">
                  <Ban className="w-4 h-4 shrink-0 text-red-700" />
                  <span>
                    {isDeclinedLock && !isCancelledLock
                      ? t.chatDisabledDeclined
                      : t.chatDisabledCancelled}
                  </span>
                </div>
              ) : (
                <>
                  {voiceNoteError && (
                    <div className="px-4 pt-2 text-xs text-red-700">{voiceNoteError}</div>
                  )}
                  <form
                    onSubmit={handleSend}
                    className="p-3 sm:p-4 flex items-center gap-2"
                  >
                    <VoiceMicButton
                      language={language}
                      t={t}
                      onTranscript={(spoken) => {
                        setVoiceNoteError(null);
                        setDraft((prev) => (prev ? `${prev} ${spoken}` : spoken));
                      }}
                      onUnsupported={(msg) => setVoiceNoteError(msg)}
                    />
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      maxLength={BLUEPRINT_LIMITS.CHAT_MSG_MAX}
                      placeholder={t.typeMessage}
                      className="flex-1 min-w-0 px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    <button
                      type="submit"
                      disabled={sending || !draft.trim()}
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
                    >
                      <Send className="w-4 h-4" />
                      <span>{t.sendBtn}</span>
                    </button>
                  </form>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

