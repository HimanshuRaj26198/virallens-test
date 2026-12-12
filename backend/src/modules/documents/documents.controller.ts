import { pipeline } from 'node:stream/promises';
import type { Request, Response } from 'express';
import { getAuth } from '@modules/auth';
import type { PaginationQuery } from '@shared/http/pagination';
import { sendNoContent, sendSuccess } from '@shared/http/response';
import { getValidatedParams, getValidatedQuery } from '@shared/middleware/validate';
import { DOCUMENT_FORMATS } from '@utils/document-formats';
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

export async function uploadVersion(req: Request, res: Response): Promise<void> {
  const { userId, userCode } = getAuth(req);
  const { documentId } = getValidatedParams<DocumentIdParams>(res);
  const file = req.file
    ? { buffer: req.file.buffer, originalName: req.file.originalname, sizeBytes: req.file.size }
    : undefined;
  const document = await documentsService.uploadNewVersion({ userId, userCode }, documentId, file);
  sendSuccess(res, { document }, 201);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const { documentId } = getValidatedParams<DocumentIdParams>(res);
  const document = await documentsService.getDocumentDetail(getAuth(req).userId, documentId);
  sendSuccess(res, { document });
}

export async function list(req: Request, res: Response): Promise<void> {
  const page = await documentsService.listDocuments(
    getAuth(req).userId,
    getValidatedQuery<PaginationQuery>(res),
  );
  sendSuccess(res, page);
}

// A plain-ASCII fallback name for old clients; filename* carries the real (UTF-8) name.
// Only PDFs may display inline (the app's viewer reads them). Every other type is an
// attachment, so a file opened directly by URL is downloaded, never rendered on our origin.
function contentDisposition(name: string, mimeType: string): string {
  const asciiName = name.replace(/[^\x20-\x7e]|["\\]/g, '_');
  const disposition = mimeType === DOCUMENT_FORMATS.pdf.mimeType ? 'inline' : 'attachment';
  return `${disposition}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

export async function file(req: Request, res: Response): Promise<void> {
  const { documentId } = getValidatedParams<DocumentIdParams>(res);
  const stored = await documentsService.openDocumentFile(getAuth(req).userId, documentId);

  res.setHeader('Content-Type', stored.mimeType);
  res.setHeader('Content-Disposition', contentDisposition(stored.name, stored.mimeType));
  if (stored.contentLength !== undefined) res.setHeader('Content-Length', stored.contentLength);
  try {
    await pipeline(stored.body, res);
  } catch (error) {
    // The client closed the preview mid-download: nothing went wrong on our side.
    if (req.destroyed || res.destroyed) return;
    throw error;
  }
}

export async function remove(req: Request, res: Response): Promise<void> {
  const { documentId } = getValidatedParams<DocumentIdParams>(res);
  await documentsService.deleteDocument(getAuth(req).userId, documentId);
  sendNoContent(res);
}
