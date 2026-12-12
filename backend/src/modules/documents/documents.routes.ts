import { Router } from 'express';
import { requireAuth } from '@modules/auth';
import { config } from '@shared/config/env';
import { UPLOAD_LIMITS } from '@shared/config/constants';
import { paginationQuerySchema } from '@shared/http/pagination';
import { createRateLimiter } from '@shared/middleware/rate-limit';
import { singleFileUpload } from '@shared/middleware/upload';
import { validateParams, validateQuery } from '@shared/middleware/validate';
import * as documentsController from './documents.controller';
import { documentIdParamsSchema } from './documents.schema';

const uploadRateLimiter = createRateLimiter({
  windowMs: UPLOAD_LIMITS.RATE_LIMIT_WINDOW_MS,
  limit: config.uploads.rateLimitMax,
});

export const documentsRouter = Router();

// Auth runs before multer, so anonymous requests are rejected before any file is read.
documentsRouter.use(requireAuth);

documentsRouter.get('/', validateQuery(paginationQuerySchema), documentsController.list);
documentsRouter.post('/', uploadRateLimiter, singleFileUpload, documentsController.upload);
documentsRouter.get(
  '/:documentId',
  validateParams(documentIdParamsSchema),
  documentsController.detail,
);
// Params are validated before multer, so a bad id is rejected before any file is read.
documentsRouter.post(
  '/:documentId/versions',
  uploadRateLimiter,
  validateParams(documentIdParamsSchema),
  singleFileUpload,
  documentsController.uploadVersion,
);
documentsRouter.get(
  '/:documentId/file',
  validateParams(documentIdParamsSchema),
  documentsController.file,
);
documentsRouter.delete(
  '/:documentId',
  validateParams(documentIdParamsSchema),
  documentsController.remove,
);
