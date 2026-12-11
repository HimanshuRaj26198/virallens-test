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
} as const;

export const PDF_MIME_TYPE = 'application/pdf';

export const DOCUMENT_STATUSES = ['uploaded', 'processing', 'ready', 'failed'] as const;

export const PAGINATION = {
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
} as const;
