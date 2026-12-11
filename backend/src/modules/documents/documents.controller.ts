import type { Request, Response } from 'express';
import { getAuth } from '@modules/auth';
import type { PaginationQuery } from '@shared/http/pagination';
import { sendNoContent, sendSuccess } from '@shared/http/response';
import { getValidatedParams, getValidatedQuery } from '@shared/middleware/validate';
import type { DocumentIdParams } from './documents.schema';
import * as documentsService from './documents.service';

export async function upload(req: Request, res: Response): Promise<void> {
  const { userId, userCode } = getAuth(req);
  const file = req.file
    ? { buffer: req.file.buffer, originalName: req.file.originalname, sizeBytes: req.file.size }
    : undefined;
  const document = await documentsService.uploadDocument({ userId, userCode }, file);
  sendSuccess(res, { document }, 201);
}

export async function list(req: Request, res: Response): Promise<void> {
  const page = await documentsService.listDocuments(
    getAuth(req).userId,
    getValidatedQuery<PaginationQuery>(res),
  );
  sendSuccess(res, page);
}

export async function remove(req: Request, res: Response): Promise<void> {
  const { documentId } = getValidatedParams<DocumentIdParams>(res);
  await documentsService.deleteDocument(getAuth(req).userId, documentId);
  sendNoContent(res);
}
