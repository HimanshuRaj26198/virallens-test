import { Router } from 'express';
import { passwordConfirmationSchema, requireAuth } from '@modules/auth';
import { authRateLimiter } from '@shared/middleware/rate-limit';
import { validateBody } from '@shared/middleware/validate';
import * as accountController from './account.controller';

export const accountRouter = Router();

// Rate-limited like login, because it checks a password.
accountRouter.delete(
  '/',
  requireAuth,
  authRateLimiter,
  validateBody(passwordConfirmationSchema),
  accountController.remove,
);
