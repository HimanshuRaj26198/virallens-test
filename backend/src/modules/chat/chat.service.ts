import { ANSWER_TEXT, CHAT_LIMITS } from '@shared/config/constants';
import { withTransaction } from '@shared/db/transaction';
import { ConflictError, NotFoundError } from '@shared/errors/app-error';
import type { Paginated, PaginationQuery } from '@shared/http/pagination';
import { logger } from '@shared/logger/logger';
import { runAnswerGraph } from './answer-graph';
import type { VerifiedAnswer } from './answer-verification';
import {
  countMessages,
  createMessage,
  createThread,
  deleteAllChatsForUser,
  deleteMessagesForThread,
  deleteThreadRecord,
  findThread,
  listMessages,
  listRecentTurns,
  listThreads,
  redactCitationsOf,
  renameThread,
  touchThread,
} from './chat.repository';
import type { AnswerEvent, ChatMessage, ThreadSummary } from './chat.types';

function threadNotFound(): NotFoundError {
  return new NotFoundError('Conversation not found.', 'THREAD_NOT_FOUND');
}

function titleFrom(question: string): string {
  const flat = question.replace(/\s+/g, ' ').trim();
  const max = CHAT_LIMITS.THREAD_TITLE_MAX_LENGTH;
  return flat.length <= max ? flat : `${flat.slice(0, max - 1)}…`;
}

export async function startThread(userId: string): Promise<ThreadSummary> {
  return createThread(userId, ANSWER_TEXT.DEFAULT_THREAD_TITLE);
}

export async function listUserThreads(
  userId: string,
  pagination: PaginationQuery,
): Promise<Paginated<ThreadSummary>> {
  const { items, total } = await listThreads(userId, pagination);
  return { items, total, page: pagination.page, pageSize: pagination.pageSize };
}

export async function getThreadMessages(userId: string, threadId: string) {
  const thread = await findThread(userId, threadId);
  if (!thread) throw threadNotFound();
  return listMessages(userId, threadId);
}

export async function renameUserThread(userId: string, threadId: string, title: string) {
  const thread = await renameThread(userId, threadId, title);
  if (!thread) throw threadNotFound();
  return thread;
}

export async function deleteThread(userId: string, threadId: string): Promise<void> {
  const deleted = await withTransaction(async () => {
    await deleteMessagesForThread(userId, threadId);
    return deleteThreadRecord(userId, threadId);
  });
  if (!deleted) throw threadNotFound();
}

// Account deletion, inside the caller's transaction: every conversation and message.
export async function deleteAllThreads(userId: string): Promise<void> {
  await deleteAllChatsForUser(userId);
}

// Called inside the document-delete transaction.
export async function redactDocumentCitations(userId: string, documentId: string) {
  await redactCitationsOf(userId, documentId, ANSWER_TEXT.REDACTED);
}

type AskInput = {
  userId: string;
  threadId: string;
  question: string;
  signal: AbortSignal;
  onEvent: (event: AnswerEvent) => void;
};

// Checked before anything is streamed, so these failures are ordinary JSON errors.
async function prepareAsk(userId: string, threadId: string) {
  const thread = await findThread(userId, threadId);
  if (!thread) throw threadNotFound();
  if ((await countMessages(userId, threadId)) >= CHAT_LIMITS.MESSAGES_PER_THREAD_MAX) {
    throw new ConflictError(
      'This conversation is full. Start a new chat to keep asking.',
      'THREAD_FULL',
    );
  }
  return thread;
}

async function answerOrFailure(
  input: AskInput,
  history: Awaited<ReturnType<typeof listRecentTurns>>,
) {
  try {
    return await runAnswerGraph(
      { question: input.question, history },
      { configurable: { thread_id: input.threadId, user_id: input.userId }, signal: input.signal },
      input.onEvent,
    );
  } catch (error) {
    const interrupted = input.signal.aborted;
    if (!interrupted) logger.error({ err: error, threadId: input.threadId }, 'Answer failed');
    const content = interrupted ? ANSWER_TEXT.INTERRUPTED : ANSWER_TEXT.FAILED;
    return { outcome: 'failed', content, citations: [] } satisfies VerifiedAnswer;
  }
}

// Saves the question, runs the answer graph, then saves what was verified: the stored answer is
// the checked result, never the raw streamed text.
export async function askQuestion(input: AskInput): Promise<void> {
  const { userId, threadId, question } = input;
  const thread = await prepareAsk(userId, threadId);
  const history = await listRecentTurns(userId, threadId, CHAT_LIMITS.HISTORY_MESSAGES);
  const userMessage = await createMessage({ threadId, userId, role: 'user', content: question });
  await touchThread(userId, threadId, thread.titleIsDefault ? titleFrom(question) : undefined);

  const result = await answerOrFailure(input, history);
  const message: ChatMessage = await createMessage({
    threadId,
    userId,
    role: 'assistant',
    content: result.content,
    outcome: result.outcome,
    citations: result.citations,
  });
  await touchThread(userId, threadId);
  logger.info({ userId, threadId, outcome: result.outcome }, 'Question answered');
  input.onEvent({ event: 'final', data: { userMessage, message } });
}
