export const APP_NAME = "DocLens";

export const API_BASE_PATH = "/api/v1";

export const ROUTES = {
  home: "/",
  login: "/login",
  signup: "/signup",
  chat: "/chat",
} as const;

// Where to send people after they log in, unless a safe `next` path was given.
export const DEFAULT_AUTHENTICATED_ROUTE = ROUTES.chat;

// Must match the backend's AUTH_COOKIE_NAME. Only its presence is checked here, for redirects;
// the backend verifies it on every request.
export const SESSION_COOKIE_NAME = "dl_session";

// Mirrors the backend's validation, for instant feedback. The backend still validates everything.
export const AUTH_LIMITS = {
  NAME_MAX_LENGTH: 80,
  EMAIL_MAX_LENGTH: 254,
  PASSWORD_MIN_LENGTH: 8,
  PASSWORD_MAX_BYTES: 72,
} as const;

export const PDF_MIME_TYPE = "application/pdf";

// Mirrors the backend's upload rules. The backend checks the real file bytes again.
export const UPLOAD_LIMITS = {
  MAX_FILE_BYTES: 25 * 1024 * 1024,
  // Extensions decide (browsers often send no type for .md, .csv or .tsv on Windows).
  ACCEPTED_EXTENSIONS: [
    ".pdf",
    ".docx",
    ".doc",
    ".xlsx",
    ".xlsm",
    ".xls",
    ".ods",
    ".csv",
    ".tsv",
    ".pptx",
    ".txt",
    ".md",
    ".markdown",
  ],
  ACCEPTED_TYPES_TEXT: "PDF, Word, Excel, CSV, PowerPoint, text or Markdown",
  FILE_FIELD: "file",
  // Files chosen at once. Below the backend's 30 uploads per 15 minutes, so one batch can't
  // use up the limit by itself.
  MAX_FILES_PER_BATCH: 20,
} as const;

// The same-origin /api proxy must accept the largest upload (plus multipart overhead) and wait
// long enough for it to be stored.
export const PROXY_LIMITS = {
  MAX_BODY_BYTES: UPLOAD_LIMITS.MAX_FILE_BYTES + 1024 * 1024,
  TIMEOUT_MS: 5 * 60 * 1000,
} as const;

export const DOCUMENTS_PAGE_SIZE = 50;

export const CHAT_LIMITS = {
  QUESTION_MAX_LENGTH: 2000,
  // Show the character counter once a question gets this close to the limit.
  COUNTER_THRESHOLD: 200,
} as const;

export const PDF_PREVIEW = {
  MIN_ZOOM: 0.5,
  MAX_ZOOM: 3,
  ZOOM_STEP: 0.25,
  // Pages start rendering this far before they scroll into view, so scrolling looks seamless.
  PRERENDER_MARGIN: "1200px 0px",
  // Height ÷ width of an A4 page, used for placeholders until a page's real size is known.
  DEFAULT_PAGE_RATIO: 1.414,
} as const;

// Path of one conversation. Thread ids are server-made UUIDs, so they are safe in a URL.
export function threadPath(threadId: string): string {
  return `${ROUTES.chat}/${encodeURIComponent(threadId)}`;
}

export const THREADS_PAGE_SIZE = 50;

// How often the vault re-checks documents while any of them is still being processed.
export const DOCUMENT_POLL_INTERVAL_MS = 3000;
