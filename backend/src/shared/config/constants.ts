export const API_PREFIX = '/api/v1';

export const JSON_BODY_LIMIT = '100kb';

export const AUTH_LIMITS = {
  NAME_MAX_LENGTH: 80,
  EMAIL_MAX_LENGTH: 254,
  PASSWORD_MIN_LENGTH: 8,
  // bcrypt silently ignores everything after 72 bytes, so longer passwords are rejected.
  PASSWORD_MAX_BYTES: 72,
  LOGIN_PASSWORD_MAX_LENGTH: 1024,
  BCRYPT_ROUNDS: 12,
} as const;

export const AUTH_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

// USR- + 5 characters. The alphabet leaves out look-alikes (0/O, 1/I/L) and U, so codes are
// easy to read aloud and copy. 30^5 ≈ 24.3M combinations; collisions are retried.
export const USER_CODE = {
  PREFIX: 'USR-',
  LENGTH: 5,
  ALPHABET: '23456789ABCDEFGHJKMNPQRSTVWXYZ',
  MAX_GENERATION_ATTEMPTS: 5,
} as const;

export const UPLOAD_LIMITS = {
  MAX_FILE_BYTES: 25 * 1024 * 1024,
  // Field name of the file in multipart uploads.
  FILE_FIELD: 'file',
  DISPLAY_NAME_MAX_LENGTH: 200,
  RATE_LIMIT_WINDOW_MS: 15 * 60 * 1000,
  // What an Office file (a ZIP) may expand to. Real documents under 25 MB stay far below this;
  // a "zip bomb" doesn't, and is refused before any parser opens it.
  MAX_ARCHIVE_EXPANDED_BYTES: 300 * 1024 * 1024,
} as const;

// A document is `ready` while it has an active version, even if a newer one is processing.
export const DOCUMENT_STATUSES = ['uploaded', 'processing', 'ready', 'failed'] as const;

// `superseded`: replaced by a newer ready version; its chunks and file are gone.
export const VERSION_STATUSES = [
  'uploaded',
  'processing',
  'ready',
  'failed',
  'superseded',
] as const;

export const INGESTION = {
  MAX_PAGES: 300,
  // Pages sent to the model per transcription request. Small batches keep each response well
  // under the output limit, even for pages that are one dense table.
  PAGES_PER_BATCH: 4,
  BATCH_CONCURRENCY: 3,
  TRANSCRIPTION_MAX_OUTPUT_TOKENS: 32_000,
  EMBEDDING_BATCH_SIZE: 64,
  // Characters of the transcribed text the summary sees (≈ the first 40 pages of prose).
  SUMMARY_INPUT_MAX_CHARS: 80_000,
  SUMMARY_MAX_OUTPUT_TOKENS: 2_000,
  SUGGESTED_QUESTIONS: 4,
  // A document with less text than this after transcription is treated as unreadable.
  MIN_TEXT_CHARS: 20,
  // Text extracted from one file (Word, Excel, CSV…). Beyond this a file is split by the user
  // rather than filling the database with chunks: ~1,000 chunks at this size.
  MAX_EXTRACTED_CHARS: 1_500_000,
  // Units a non-PDF file may have (sheets' row blocks, slides, sections); like MAX_PAGES.
  MAX_UNITS: 2_000,
  // Documents without pages are split into sections of about this size when they have no
  // headings, so a citation can say roughly where a passage is.
  SECTION_TARGET_CHARS: 6_000,
  // Spreadsheet rows per citable block. Each block repeats the header row, so a citation can
  // point at "rows 52–76" and every chunk keeps its column names.
  SPREADSHEET_ROWS_PER_UNIT: 25,
  // Non-empty rows × columns a sheet may span. Guards against a sparse sheet whose few cells
  // sit far apart and would expand into an enormous grid.
  MAX_SHEET_GRID_CELLS: 2_000_000,
} as const;

export const CHUNKING = {
  // ≈ 400–600 tokens: small enough to cite precisely, big enough to hold a table section.
  TARGET_CHARS: 2_000,
  MAX_CHARS: 3_500,
  // The trailing paragraph of a chunk is repeated at the start of the next one if it is this
  // short, so a sentence that spans the boundary is still found. Tables are never repeated.
  OVERLAP_MAX_CHARS: 400,
} as const;

export const RETRIEVAL = {
  // $vectorSearch candidates per result: higher is more accurate and slower.
  CANDIDATES_PER_RESULT: 20,
  VECTOR_INDEX_NAME: 'chunk_embedding_index',
} as const;

export const JOBS = {
  POLL_INTERVAL_MS: 2_000,
  MAX_ATTEMPTS: 3,
  RETRY_BASE_DELAY_MS: 10_000,
  // A running job whose lock is older than this is assumed crashed and is picked up again.
  LOCK_TIMEOUT_MS: 15 * 60 * 1000,
} as const;

export const CHAT_LIMITS = {
  QUESTION_MAX_LENGTH: 2_000,
  THREAD_TITLE_MAX_LENGTH: 80,
  // Earlier turns, used only to understand the latest message (never as a source of facts).
  HISTORY_MESSAGES: 6,
  MESSAGES_PER_THREAD_MAX: 200,
  ANSWER_MAX_OUTPUT_TOKENS: 4_000,
  UNDERSTAND_MAX_OUTPUT_TOKENS: 600,
  CITATION_SNIPPET_MAX_CHARS: 400,
  RATE_LIMIT_WINDOW_MS: 5 * 60 * 1000,
} as const;

// The exact reply the model must give when the sources don't answer the question.
export const NOT_FOUND_SENTINEL = 'NOT_FOUND';

// `conversation`: a reply to small talk ("hi", "thanks"). It states nothing from the documents,
// so it carries no citations and is shown differently from an answer.
// `library`: a description of the user's vault (which documents, their status), built from the
// vault's own records rather than by the model.
export const ANSWER_OUTCOMES = [
  'answered',
  'not_found',
  'failed',
  'conversation',
  'library',
] as const;

// What the user is told, and what is saved, when there is no valid answer to show.
export const ANSWER_TEXT = {
  NOT_FOUND: "I couldn't find this in your documents.",
  FAILED:
    "I couldn't give an answer I can back up with your documents, so I'm not showing one. Try rephrasing the question.",
  INTERRUPTED: 'The answer was interrupted before it finished.',
  REDACTED: 'This answer was removed because a document it was based on has been deleted.',
  DEFAULT_THREAD_TITLE: 'New chat',
} as const;

export const PAGINATION = {
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
} as const;
