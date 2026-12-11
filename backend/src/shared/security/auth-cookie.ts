import type { CookieOptions, Request, Response } from 'express';
import { config } from '@shared/config/env';

// httpOnly: never readable by JavaScript. SameSite=Lax: not sent on cross-site POSTs (CSRF).
function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    path: '/',
  };
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(config.auth.cookieName, token, {
    ...cookieOptions(),
    maxAge: config.auth.jwtExpiresInSeconds * 1000,
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(config.auth.cookieName, cookieOptions());
}

export function readAuthCookie(req: Request): string | null {
  const cookies: unknown = req.cookies;
  if (typeof cookies !== 'object' || cookies === null) return null;
  const value: unknown = (cookies as Record<string, unknown>)[config.auth.cookieName];
  return typeof value === 'string' && value.length > 0 ? value : null;
}
