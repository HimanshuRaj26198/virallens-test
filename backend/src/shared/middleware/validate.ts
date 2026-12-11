import type { RequestHandler, Response } from 'express';
import type { z, ZodType } from 'zod';
import { ValidationError } from '@shared/errors/app-error';

type RequestPart = 'body' | 'query' | 'params';

function parseOrThrow<S extends ZodType>(schema: S, value: unknown, part: RequestPart): z.infer<S> {
  const result = schema.safeParse(value ?? {});
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.') || part,
      message: issue.message,
    }));
    throw new ValidationError(details);
  }
  return result.data;
}

// Replaces req.body with the parsed value, so controllers only ever see validated data.
export function validateBody(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    req.body = parseOrThrow(schema, req.body, 'body');
    next();
  };
}

// Express 5 makes req.query read-only, so parsed query/params live in res.locals and are read
// back with getValidatedQuery / getValidatedParams.
export function validateQuery(schema: ZodType): RequestHandler {
  return (req, res, next) => {
    res.locals.validatedQuery = parseOrThrow(schema, req.query, 'query');
    next();
  };
}

export function validateParams(schema: ZodType): RequestHandler {
  return (req, res, next) => {
    res.locals.validatedParams = parseOrThrow(schema, req.params, 'params');
    next();
  };
}

// The type parameter must match the schema passed to the validator on the same route.
export function getValidatedQuery<T>(res: Response): T {
  return res.locals.validatedQuery as T;
}

export function getValidatedParams<T>(res: Response): T {
  return res.locals.validatedParams as T;
}
