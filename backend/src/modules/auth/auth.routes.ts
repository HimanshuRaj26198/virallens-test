import { Router } from 'express';
import { authRateLimiter } from '@shared/middleware/rate-limit';
import { validateBody } from '@shared/middleware/validate';
import * as authController from './auth.controller';
import { requireAuth } from './auth.middleware';
import { loginSchema, signupSchema } from './auth.schema';

export const authRouter = Router();

authRouter.post('/signup', authRateLimiter, validateBody(signupSchema), authController.signup);
authRouter.post('/login', authRateLimiter, validateBody(loginSchema), authController.login);
authRouter.post('/logout', authController.logout);
authRouter.get('/me', requireAuth, authController.me);
