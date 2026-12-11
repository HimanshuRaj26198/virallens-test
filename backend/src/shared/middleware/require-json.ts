import type { Request, RequestHandler } from 'express';
import { UnsupportedMediaTypeError } from '@shared/errors/app-error';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const ALLOWED_BODY_TYPES = ['application/json', 'multipart/form-data'];

// req.is() treats `Content-Length: 0` as a body, and browsers send exactly that for an
// empty POST (e.g. logout). So check the actual size instead.
function hasRequestBody(req: Request): boolean {
  if (req.headers['transfer-encoding'] !== undefined) return true;
  return Number(req.headers['content-length'] ?? 0) > 0;
}

// Rejects simple cross-site form posts (urlencoded / text/plain). Together with SameSite cookies
// this blocks CSRF. Requests without a body (e.g. logout) are allowed through.
export const requireJsonForMutations: RequestHandler = (req, _res, next) => {
  if (
    STATE_CHANGING_METHODS.has(req.method) &&
    hasRequestBody(req) &&
    !req.is(ALLOWED_BODY_TYPES)
  ) {
    throw new UnsupportedMediaTypeError();
  }
  next();
};
