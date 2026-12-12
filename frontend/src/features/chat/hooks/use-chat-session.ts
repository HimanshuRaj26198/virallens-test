"use client";

import { createContext, useContext } from "react";
import type { AnswerError, PendingAnswer } from "../chat.types";

export type ChatSession = {
  pending: PendingAnswer | null;
  error: AnswerError | null;
  // Asks in an existing thread, or creates one first (threadId null) and opens it.
  ask: (threadId: string | null, question: string) => Promise<void>;
  dismissError: () => void;
};

export const ChatSessionContext = createContext<ChatSession | null>(null);

export function useChatSession(): ChatSession {
  const session = useContext(ChatSessionContext);
  if (!session) throw new Error("useChatSession must be used inside ChatSessionProvider");
  return session;
}
