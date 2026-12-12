// Mirrors the backend's chat types.
// "conversation": a reply to small talk. It states nothing from the documents, so it has no
// sources and is styled as a plain message, never as an answer.
// "library": a description of the vault (which documents, their status), built by the server
// from the vault's records; its source is the vault itself.
export type AnswerOutcome = "answered" | "not_found" | "failed" | "conversation" | "library";

export type Citation = {
  marker: number;
  documentId: string;
  documentName: string;
  versionNumber: number;
  pageStart: number;
  pageEnd: number;
  // Where in a file without pages ("Sheet “Q3”, rows 2–26", "Slide 4"); null for PDF pages.
  location: string | null;
  // null once the document is deleted: the citation then only says "source deleted".
  snippet: string | null;
  sourceDeleted: boolean;
};

export type ChatMessage = {
  id: string;
  threadId: string;
  role: "user" | "assistant";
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

export type AnswerStage = "starting" | "searching" | "writing";

// An answer being streamed. `text` is only a preview: the saved, verified message replaces it.
export type PendingAnswer = {
  threadId: string;
  question: string;
  stage: AnswerStage;
  text: string;
};

// threadId is null when the conversation itself couldn't be created.
export type AnswerError = { threadId: string | null; question: string; message: string };
