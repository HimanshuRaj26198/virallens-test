import type { Request, Response } from 'express';
import { getAuth } from '@modules/auth';
import type { PaginationQuery } from '@shared/http/pagination';
import { sendNoContent, sendSuccess } from '@shared/http/response';
import { createEventStream } from '@shared/http/sse';
import { getValidatedParams, getValidatedQuery } from '@shared/middleware/validate';
import type { AskQuestionBody, RenameThreadBody, ThreadIdParams } from './chat.schema';
import * as chatService from './chat.service';

export async function create(req: Request, res: Response): Promise<void> {
  const thread = await chatService.startThread(getAuth(req).userId);
  sendSuccess(res, { thread }, 201);
}

export async function list(req: Request, res: Response): Promise<void> {
  const page = await chatService.listUserThreads(
    getAuth(req).userId,
    getValidatedQuery<PaginationQuery>(res),
  );
  sendSuccess(res, page);
}

export async function messages(req: Request, res: Response): Promise<void> {
  const { threadId } = getValidatedParams<ThreadIdParams>(res);
  const items = await chatService.getThreadMessages(getAuth(req).userId, threadId);
  sendSuccess(res, { items });
}

export async function rename(req: Request, res: Response): Promise<void> {
  const { threadId } = getValidatedParams<ThreadIdParams>(res);
  const { title } = req.body as RenameThreadBody;
  const thread = await chatService.renameUserThread(getAuth(req).userId, threadId, title);
  sendSuccess(res, { thread });
}

export async function remove(req: Request, res: Response): Promise<void> {
  const { threadId } = getValidatedParams<ThreadIdParams>(res);
  await chatService.deleteThread(getAuth(req).userId, threadId);
  sendNoContent(res);
}

// Streams the answer as Server-Sent Events. If the client goes away, the model call is aborted
// so we stop paying for an answer nobody will read.
export async function ask(req: Request, res: Response): Promise<void> {
  const { threadId } = getValidatedParams<ThreadIdParams>(res);
  const { question } = req.body as AskQuestionBody;
  const abort = new AbortController();
  res.on('close', () => {
    if (!res.writableFinished) abort.abort();
  });
  const stream = createEventStream(res);
  try {
    await chatService.askQuestion({
      userId: getAuth(req).userId,
      threadId,
      question,
      signal: abort.signal,
      onEvent: ({ event, data }) => stream.send(event, data),
    });
  } catch (error) {
    // Before the stream starts, the normal error handler answers with JSON.
    if (!stream.started) throw error;
    req.log.error({ err: error }, 'Answer stream failed');
    stream.send('error', { code: 'ANSWER_FAILED', message: 'Something went wrong. Try again.' });
  } finally {
    if (stream.started) stream.end();
  }
}
