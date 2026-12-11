import { rateLimit } from 'express-rate-limit';
import { config } from '@shared/config/env';
import { AUTH_RATE_LIMIT_WINDOW_MS } from '@shared/config/constants';
import { sendError } from '@shared/http/response';

type RateLimiterOptions = { windowMs: number; limit: number };

export function createRateLimiter({ windowMs, limit }: RateLimiterOptions) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      sendError(res, {
        status: 429,
        code: 'RATE_LIMITED',
        message: 'Too many attempts. Please wait a few minutes and try again.',
      });
    },
  });
}

export const authRateLimiter = createRateLimiter({
  windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
  limit: config.auth.rateLimitMax,
});
