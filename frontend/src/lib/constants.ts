export const APP_NAME = "DocLens";

export const API_BASE_PATH = "/api/v1";

export const ROUTES = {
  home: "/",
  login: "/login",
  signup: "/signup",
  documents: "/documents",
} as const;

// Where to send people after they log in, unless a safe `next` path was given.
export const DEFAULT_AUTHENTICATED_ROUTE = ROUTES.documents;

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

// Mirrors the backend's upload rules. The backend checks the real file bytes again.
export const UPLOAD_LIMITS = {
  MAX_FILE_BYTES: 25 * 1024 * 1024,
  ACCEPTED_MIME_TYPES: ["application/pdf"],
  ACCEPTED_EXTENSIONS: [".pdf"],
  FILE_FIELD: "file",
} as const;

export const DOCUMENTS_PAGE_SIZE = 50;
