import type { Request, Response } from 'express';
import { sendNoContent, sendSuccess } from '@shared/http/response';
import { clearAuthCookie, readAuthCookie, setAuthCookie } from '@shared/security/auth-cookie';
import { getAuth } from './auth.middleware';
import type { LoginInput, SignupInput } from './auth.schema';
import * as authService from './auth.service';

type BodyRequest<T> = Request<Record<string, string>, unknown, T>;

export async function signup(req: BodyRequest<SignupInput>, res: Response): Promise<void> {
  const { user, token } = await authService.signup(req.body);
  setAuthCookie(res, token);
  sendSuccess(res, { user }, 201);
}

export async function login(req: BodyRequest<LoginInput>, res: Response): Promise<void> {
  const { user, token } = await authService.login(req.body);
  setAuthCookie(res, token);
  sendSuccess(res, { user });
}

// Works even with an expired or missing session, so logging out can never fail.
export async function logout(req: Request, res: Response): Promise<void> {
  await authService.logout(readAuthCookie(req));
  clearAuthCookie(res);
  sendNoContent(res);
}

export function me(req: Request, res: Response): void {
  sendSuccess(res, { user: getAuth(req).user });
}
