import type { Request, Response } from 'express';
import { getAuth, type PasswordConfirmationInput } from '@modules/auth';
import { sendNoContent } from '@shared/http/response';
import { clearAuthCookie } from '@shared/security/auth-cookie';
import * as accountService from './account.service';

type BodyRequest<T> = Request<Record<string, string>, unknown, T>;

export async function remove(req: BodyRequest<PasswordConfirmationInput>, res: Response) {
  const { userId, userCode } = getAuth(req);
  await accountService.deleteAccount({ userId, userCode }, req.body.password);
  clearAuthCookie(res);
  sendNoContent(res);
}
