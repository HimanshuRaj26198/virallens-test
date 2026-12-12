import cookieParser from 'cookie-parser';
import express, { Router, type Express } from 'express';
import helmet from 'helmet';
import { accountRouter } from '@modules/account';
import { authRouter } from '@modules/auth';
import { chatRouter } from '@modules/chat';
import { documentsRouter } from '@modules/documents';
import { config } from '@shared/config/env';
import { API_PREFIX, JSON_BODY_LIMIT } from '@shared/config/constants';
import { isDatabaseConnected } from '@shared/db/connection';
import { sendError, sendSuccess } from '@shared/http/response';
import { httpLogger } from '@shared/logger/logger';
import {
  errorHandler,
  notFoundHandler,
  streamErrorHandler,
} from '@shared/middleware/error-handler';
import { requireJsonForMutations } from '@shared/middleware/require-json';

function createApiRouter(): Router {
  const api = Router();

  // API responses can hold private data: never let a browser or proxy cache them.
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  api.get('/health', (_req, res) => {
    if (!isDatabaseConnected()) {
      sendError(res, {
        status: 503,
        code: 'DB_UNAVAILABLE',
        message: 'Database is not connected.',
      });
      return;
    }
    sendSuccess(res, { status: 'ok' });
  });

  api.use('/auth', authRouter);
  api.use('/account', accountRouter);
  api.use('/documents', documentsRouter);
  api.use('/threads', chatRouter);
  return api;
}

// Builds the app without listening, so it can be started by server.ts or used in tests.
export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  app.use(httpLogger);
  app.use(helmet());
  app.use(requireJsonForMutations);
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use(cookieParser());

  app.use(API_PREFIX, createApiRouter());

  app.use(notFoundHandler);
  app.use(streamErrorHandler);
  app.use(errorHandler);
  return app;
}
