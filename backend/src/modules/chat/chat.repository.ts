import { Types } from 'mongoose';
import { CHAT_LIMITS } from '@shared/config/constants';
import type { PaginationQuery } from '@shared/http/pagination';
import { toSkip } from '@shared/http/pagination';
import { MessageModel, ThreadModel } from './chat.models';
import type { AnswerOutcome, ChatMessage, Citation, NewMessage, ThreadSummary } from './chat.types';

// Every function takes userId and filters by it: a thread and its messages are only ever
// visible to, or changeable by, their owner.

type ThreadRecord = {
  _id: string;
  title: string;
  titleIsDefault: boolean;
  createdAt: Date;
  lastMessageAt: Date;
};

type MessageRecord = {
  _id: Types.ObjectId;
  threadId: string;
  role: 'user' | 'assistant';
  content: string;
  outcome?: AnswerOutcome;
  citations: (Omit<Citation, 'documentId'> & { documentId: Types.ObjectId })[];
  redacted: boolean;
  createdAt: Date;
};

function toThread(record: ThreadRecord): ThreadSummary {
  return {
    id: record._id,
    title: record.title,
    createdAt: record.createdAt.toISOString(),
    lastMessageAt: record.lastMessageAt.toISOString(),
  };
}

function toMessage(record: MessageRecord): ChatMessage {
  return {
    id: record._id.toString(),
    threadId: record.threadId,
    role: record.role,
    content: record.content,
    outcome: record.outcome ?? null,
    citations: record.citations.map((citation) => ({
      ...citation,
      // Messages saved before locations existed cite PDF pages.
      location: citation.location ?? null,
      documentId: citation.documentId.toString(),
    })),
    redacted: record.redacted,
    createdAt: record.createdAt.toISOString(),
  };
}

export async function createThread(userId: string, title: string): Promise<ThreadSummary> {
  const created = await ThreadModel.create({ userId, title });
  return toThread(created.toObject<ThreadRecord>());
}

export async function findThread(userId: string, threadId: string) {
  return ThreadModel.findOne({ _id: threadId, userId })
    .select('title titleIsDefault createdAt lastMessageAt')
    .lean<ThreadRecord>();
}

export async function listThreads(userId: string, pagination: PaginationQuery) {
  const [records, total] = await Promise.all([
    ThreadModel.find({ userId })
      .sort({ lastMessageAt: -1, _id: -1 })
      .skip(toSkip(pagination))
      .limit(pagination.pageSize)
      .select('title createdAt lastMessageAt')
      .lean<ThreadRecord[]>(),
    ThreadModel.countDocuments({ userId }),
  ]);
  return { items: records.map(toThread), total };
}

export async function renameThread(userId: string, threadId: string, title: string) {
  const record = await ThreadModel.findOneAndUpdate(
    { _id: threadId, userId },
    { $set: { title, titleIsDefault: false } },
    { new: true },
  ).lean<ThreadRecord>();
  return record ? toThread(record) : null;
}

export async function touchThread(userId: string, threadId: string, title?: string) {
  await ThreadModel.updateOne(
    { _id: threadId, userId },
    { $set: { lastMessageAt: new Date(), ...(title ? { title, titleIsDefault: false } : {}) } },
  );
}

export async function deleteThreadRecord(userId: string, threadId: string): Promise<boolean> {
  const result = await ThreadModel.deleteOne({ _id: threadId, userId });
  return result.deletedCount === 1;
}

export async function deleteMessagesForThread(userId: string, threadId: string) {
  await MessageModel.deleteMany({ userId, threadId });
}

export async function deleteAllChatsForUser(userId: string): Promise<void> {
  await MessageModel.deleteMany({ userId });
  await ThreadModel.deleteMany({ userId });
}

export async function listMessages(userId: string, threadId: string): Promise<ChatMessage[]> {
  const records = await MessageModel.find({ userId, threadId })
    .sort({ createdAt: 1, _id: 1 })
    .limit(CHAT_LIMITS.MESSAGES_PER_THREAD_MAX)
    .lean<MessageRecord[]>();
  return records.map(toMessage);
}

// The last few turns, oldest first, for rewriting a follow-up question. Failed answers are
// skipped (their text is a failure notice, not conversation), and so are redacted ones.
export async function listRecentTurns(userId: string, threadId: string, limit: number) {
  const records = await MessageModel.find({ userId, threadId, redacted: false })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .select('role content outcome')
    .lean<Pick<MessageRecord, 'role' | 'content' | 'outcome'>[]>();
  return records
    .reverse()
    .filter((record) => record.outcome !== 'failed')
    .map((record) => ({ role: record.role, content: record.content }));
}

export async function countMessages(userId: string, threadId: string): Promise<number> {
  return MessageModel.countDocuments({ userId, threadId });
}

export async function createMessage(message: NewMessage): Promise<ChatMessage> {
  const created = await MessageModel.create(message);
  return toMessage(created.toObject<MessageRecord>());
}

// Every answer that cited the document loses its text and the cited snippets; the citation
// stays only as "source deleted", so nothing taken from the document survives it.
export async function redactCitationsOf(
  userId: string,
  documentId: string,
  redactedText: string,
): Promise<void> {
  const id = new Types.ObjectId(documentId);
  await MessageModel.updateMany(
    { userId, 'citations.documentId': id },
    {
      $set: {
        content: redactedText,
        redacted: true,
        'citations.$[cited].snippet': null,
        'citations.$[cited].sourceDeleted': true,
      },
    },
    { arrayFilters: [{ 'cited.documentId': id }] },
  );
}
