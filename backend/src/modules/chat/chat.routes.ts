import { Router } from 'express';
import { requireAuth } from '@modules/auth';
import { config } from '@shared/config/env';
import { CHAT_LIMITS } from '@shared/config/constants';
import { paginationQuerySchema } from '@shared/http/pagination';
import { createRateLimiter } from '@shared/middleware/rate-limit';
import { validateBody, validateParams, validateQuery } from '@shared/middleware/validate';
import * as chatController from './chat.controller';
import { askQuestionSchema, renameThreadSchema, threadIdParamsSchema } from './chat.schema';

const askRateLimiter = createRateLimiter({
  windowMs: CHAT_LIMITS.RATE_LIMIT_WINDOW_MS,
  limit: config.chat.rateLimitMax,
});

export const chatRouter = Router();

chatRouter.use(requireAuth);

chatRouter.get('/', validateQuery(paginationQuerySchema), chatController.list);
chatRouter.post('/', chatController.create);
chatRouter.patch(
  '/:threadId',
  validateParams(threadIdParamsSchema),
  validateBody(renameThreadSchema),
  chatController.rename,
);
chatRouter.delete('/:threadId', validateParams(threadIdParamsSchema), chatController.remove);
chatRouter.get(
  '/:threadId/messages',
  validateParams(threadIdParamsSchema),
  chatController.messages,
);
chatRouter.post(
  '/:threadId/messages',
  askRateLimiter,
  validateParams(threadIdParamsSchema),
  validateBody(askQuestionSchema),
  chatController.ask,
);
