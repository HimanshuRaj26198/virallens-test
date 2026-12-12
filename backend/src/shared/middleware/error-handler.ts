import type { ErrorRequestHandler, RequestHandler } from 'express';
import multer from 'multer';
import { UPLOAD_LIMITS } from '@shared/config/constants';
import { AppError } from '@shared/errors/app-error';
import { sendError } from '@shared/http/response';
import { formatBytes } from '@utils/format-bytes';

type BodyParserError = { type: string; status: number };

// express.json() reports malformed or oversized bodies with a `type` field.
function isBodyParserError(error: unknown): error is BodyParserError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    typeof error.type === 'string' &&
    'status' in error &&
    typeof error.status === 'number'
  );
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  sendError(res, {
    status: 404,
    code: 'ROUTE_NOT_FOUND',
    message: 'This endpoint does not exist.',
  });
};

// A stream (e.g. a file download) failed after the response started: no JSON envelope can be
// sent now, so the connection is closed and the client sees an incomplete download. Registered
// before errorHandler, which only ever deals with responses that haven't started.
export const streamErrorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
  if (!res.headersSent) {
    next(error);
    return;
  }
  req.log.error({ err: error }, 'Request failed after the response started');
  res.destroy();
};

export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, _next) => {
  if (error instanceof AppError) {
    sendError(res, {
      status: error.statusCode,
      code: error.code,
      message: error.message,
      details: error.details,
    });
    return;
  }

  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      sendError(res, {
        status: 413,
        code: 'FILE_TOO_LARGE',
        message: `Files can be up to ${formatBytes(UPLOAD_LIMITS.MAX_FILE_BYTES)}.`,
      });
      return;
    }
    sendError(res, {
      status: 400,
      code: 'INVALID_UPLOAD',
      message: `Upload one file in the "${UPLOAD_LIMITS.FILE_FIELD}" field.`,
    });
    return;
  }

  if (isBodyParserError(error)) {
    if (error.type === 'entity.too.large') {
      sendError(res, { status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'Request is too large.' });
      return;
    }
    if (error.type === 'entity.parse.failed') {
      sendError(res, {
        status: 400,
        code: 'INVALID_JSON',
        message: 'Request body is not valid JSON.',
      });
      return;
    }
  }

  // Unexpected: log the details server-side, never send them to the client.
  req.log.error({ err: error }, 'Unhandled error');
  sendError(res, {
    status: 500,
    code: 'INTERNAL_ERROR',
    message: 'Something went wrong. Please try again.',
  });
};
