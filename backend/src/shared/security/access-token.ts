import jwt from 'jsonwebtoken';
import { config } from '@shared/config/env';

const ALGORITHM = 'HS256';

export type AccessTokenClaims = {
  userId: string;
  // Matches the user's sessionVersion; bumping it on logout revokes every issued token.
  sessionVersion: number;
};

export function signAccessToken(claims: AccessTokenClaims): string {
  return jwt.sign({ sv: claims.sessionVersion }, config.auth.jwtSecret, {
    algorithm: ALGORITHM,
    subject: claims.userId,
    expiresIn: config.auth.jwtExpiresInSeconds,
  });
}

// Returns null for anything invalid: bad signature, expired, wrong algorithm or malformed claims.
export function verifyAccessToken(token: string): AccessTokenClaims | null {
  try {
    const payload = jwt.verify(token, config.auth.jwtSecret, { algorithms: [ALGORITHM] });
    if (typeof payload === 'string') return null;
    const sessionVersion: unknown = payload.sv;
    if (typeof payload.sub !== 'string' || typeof sessionVersion !== 'number') return null;
    return { userId: payload.sub, sessionVersion };
  } catch {
    return null;
  }
}
