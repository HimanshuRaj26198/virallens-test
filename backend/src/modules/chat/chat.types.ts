import type { ANSWER_OUTCOMES } from '@shared/config/constants';

export type AnswerOutcome = (typeof ANSWER_OUTCOMES)[number];

export type Citation = {
  marker: number;
  documentId: string;
  documentName: string;
  versionNumber: number;
  pageStart: number;
  pageEnd: number;
  // Where in a file without pages ("Sheet “Q3”, rows 2–26", "Slide 4"); null for PDF pages.
  location: string | null;
  snippet: string | null;
  sourceDeleted: boolean;
};

export type ChatMessage = {
  id: string;
  threadId: string;
  role: 'user' | 'assistant';
  content: string;
  outcome: AnswerOutcome | null;
  citations: Citation[];
  redacted: boolean;
  createdAt: string;
};

export type ThreadSummary = {
  id: string;
  title: string;
  createdAt: string;
  lastMessageAt: string;
};

export type NewMessage = {
  threadId: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  outcome?: AnswerOutcome;
  citations?: Omit<Citation, 'sourceDeleted'>[];
};

// The events the ask endpoint streams (Server-Sent Events). `final` is the source of truth.
export type AnswerEvent =
  | { event: 'status'; data: { stage: 'searching' | 'writing' } }
  | { event: 'token'; data: { text: string } }
  | { event: 'final'; data: { userMessage: ChatMessage; message: ChatMessage } }
  | { event: 'error'; data: { code: string; message: string } };
