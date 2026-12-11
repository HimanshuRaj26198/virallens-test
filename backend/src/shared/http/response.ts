import type { Response } from 'express';
import type { ErrorDetail } from '@shared/errors/app-error';

export type ApiSuccess<T> = { success: true; data: T };

export type ApiFailure = {
  success: false;
  error: { code: string; message: string; details?: ErrorDetail[] };
};

type ErrorResponseOptions = {
  status: number;
  code: string;
  message: string;
  details?: ErrorDetail[];
};

// Every JSON response goes through these helpers so the envelope never drifts.
export function sendSuccess<T>(res: Response, data: T, status = 200): void {
  const body: ApiSuccess<T> = { success: true, data };
  res.status(status).json(body);
}

export function sendNoContent(res: Response): void {
  res.status(204).end();
}

export function sendError(res: Response, options: ErrorResponseOptions): void {
  const { status, code, message, details } = options;
  const body: ApiFailure = {
    success: false,
    error: details?.length ? { code, message, details } : { code, message },
  };
  res.status(status).json(body);
}
