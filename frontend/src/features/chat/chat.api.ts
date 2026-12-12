import { apiEventStream, apiRequest, type ServerEvent } from "@/lib/api-client";
import { THREADS_PAGE_SIZE } from "@/lib/constants";
import { QUERY_ROOTS } from "@/lib/query-client";
import type { Paginated } from "@/types/api";
import type { AnswerStage, ChatMessage, ThreadSummary } from "./chat.types";

export const chatKeys = {
  all: [QUERY_ROOTS.threads] as const,
  list: [QUERY_ROOTS.threads, "list"] as const,
  messages: (threadId: string) => [QUERY_ROOTS.threads, "messages", threadId] as const,
};

function threadApiPath(threadId: string): string {
  return `/threads/${encodeURIComponent(threadId)}`;
}

export function listThreads(signal?: AbortSignal): Promise<Paginated<ThreadSummary>> {
  return apiRequest(`/threads?page=1&pageSize=${THREADS_PAGE_SIZE}`, { signal });
}

export async function createThread(): Promise<ThreadSummary> {
  const result = await apiRequest<{ thread: ThreadSummary }>("/threads", {
    method: "POST",
    body: {},
  });
  return result.thread;
}

export async function listMessages(threadId: string, signal?: AbortSignal) {
  const result = await apiRequest<{ items: ChatMessage[] }>(`${threadApiPath(threadId)}/messages`, {
    signal,
  });
  return result.items;
}

export function deleteThread(threadId: string): Promise<void> {
  return apiRequest<void>(threadApiPath(threadId), { method: "DELETE" });
}

export type AnswerStreamHandlers = {
  onStage: (stage: AnswerStage) => void;
  onToken: (text: string) => void;
  onFinal: (messages: { userMessage: ChatMessage; message: ChatMessage }) => void;
  onError: (message: string) => void;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function dispatch({ event, data }: ServerEvent, handlers: AnswerStreamHandlers): void {
  if (!isRecord(data)) return;
  if (event === "status" && (data.stage === "searching" || data.stage === "writing")) {
    handlers.onStage(data.stage);
  } else if (event === "token" && typeof data.text === "string") {
    handlers.onToken(data.text);
  } else if (event === "final" && isRecord(data.message) && isRecord(data.userMessage)) {
    handlers.onFinal(data as { userMessage: ChatMessage; message: ChatMessage });
  } else if (event === "error") {
    handlers.onError(typeof data.message === "string" ? data.message : "Something went wrong.");
  }
}

// Asks a question and streams the answer. `final` carries the saved, verified messages.
export function askQuestion(
  input: { threadId: string; question: string; signal: AbortSignal },
  handlers: AnswerStreamHandlers,
): Promise<void> {
  return apiEventStream(`${threadApiPath(input.threadId)}/messages`, {
    body: { question: input.question },
    signal: input.signal,
    onEvent: (event) => dispatch(event, handlers),
  });
}
