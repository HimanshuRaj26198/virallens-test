import type { Request, RequestHandler } from 'express';
import { toPublicUser } from '@modules/users';
import { UnauthorizedError } from '@shared/errors/app-error';
import { clearAuthCookie, readAuthCookie } from '@shared/security/auth-cookie';
import { resolveSession } from './auth.service';
import type { AuthContext } from './auth.types';

// Lives in the auth module (not shared/) because it needs the user lookup.
export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = readAuthCookie(req);
  const user = token ? await resolveSession(token) : null;
  if (!user) {
    // Drop a stale cookie so the frontend doesn't keep sending it.
    if (token) clearAuthCookie(res);
    throw new UnauthorizedError();
  }
  req.auth = { userId: user.id, userCode: user.userCode, user: toPublicUser(user) };
  next();
};

// For handlers behind requireAuth. Throws rather than trusting a missing context.
export function getAuth(req: Request): AuthContext {
  if (!req.auth) throw new UnauthorizedError();
  return req.auth;
}
