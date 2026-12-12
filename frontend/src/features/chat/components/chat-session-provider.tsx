"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { isApiError } from "@/lib/api-client";
import { threadPath } from "@/lib/constants";
import { askQuestion, chatKeys, createThread } from "../chat.api";
import type { AnswerError, ChatMessage, PendingAnswer } from "../chat.types";
import { ChatSessionContext } from "../hooks/use-chat-session";

const ASK_FAILED_MESSAGE = "We couldn't get an answer. Please try again.";

function errorMessage(error: unknown): string {
  return isApiError(error) ? error.message : ASK_FAILED_MESSAGE;
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

// Lives in the chat layout, so an answer keeps streaming while the URL moves from /chat to the
// new conversation's page.
export function ChatSessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<PendingAnswer | null>(null);
  const [error, setError] = useState<AnswerError | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const saveFinal = useCallback(
    (threadId: string, saved: { userMessage: ChatMessage; message: ChatMessage }) => {
      // A refetch during the stream may already hold the saved question, so skip duplicates.
      queryClient.setQueryData<ChatMessage[]>(chatKeys.messages(threadId), (old = []) => {
        const known = new Set(old.map((message) => message.id));
        const added = [saved.userMessage, saved.message].filter(
          (message) => !known.has(message.id),
        );
        return [...old, ...added];
      });
      void queryClient.invalidateQueries({ queryKey: chatKeys.list });
    },
    [queryClient],
  );

  const stream = useCallback(
    async (threadId: string, question: string, signal: AbortSignal) => {
      const update = (change: Partial<PendingAnswer>) =>
        setPending((current) => (current ? { ...current, ...change } : current));
      await askQuestion(
        { threadId, question, signal },
        {
          onStage: (stage) => update({ stage }),
          onToken: (text) =>
            setPending((current) =>
              current ? { ...current, text: current.text + text } : current,
            ),
          onFinal: (saved) => saveFinal(threadId, saved),
          onError: (message) => setError({ threadId, question, message }),
        },
      );
    },
    [saveFinal],
  );

  const ask = useCallback(
    async (existingThreadId: string | null, question: string) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setError(null);
      let threadId = existingThreadId;
      try {
        if (!threadId) {
          const thread = await createThread();
          threadId = thread.id;
          // A brand-new thread has no history to fetch; the answer fills it in.
          queryClient.setQueryData<ChatMessage[]>(chatKeys.messages(thread.id), []);
          void queryClient.invalidateQueries({ queryKey: chatKeys.list });
          setPending({ threadId, question, stage: "starting", text: "" });
          router.replace(threadPath(thread.id), { scroll: false });
        } else {
          setPending({ threadId, question, stage: "starting", text: "" });
        }
        await stream(threadId, question, controller.signal);
      } catch (cause) {
        if (!isAbort(cause)) setError({ threadId, question, message: errorMessage(cause) });
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setPending(null);
        }
      }
    },
    [queryClient, router, stream],
  );

  const session = useMemo(
    () => ({ pending, error, ask, dismissError: () => setError(null) }),
    [pending, error, ask],
  );

  return <ChatSessionContext value={session}>{children}</ChatSessionContext>;
}
