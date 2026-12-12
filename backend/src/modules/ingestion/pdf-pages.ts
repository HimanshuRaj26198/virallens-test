import type { Readable } from 'node:stream';
import { EncryptedPDFError, PDFDocument } from 'pdf-lib';
import { INGESTION } from '@shared/config/constants';
import { ingestionErrors } from './ingestion.errors';

export type PageBatch = { firstPage: number; lastPage: number; pdfBase64: string };

export async function readStream(stream: Readable): Promise<Buffer> {
  const parts: Buffer[] = [];
  for await (const part of stream) {
    parts.push(Buffer.isBuffer(part) ? part : Buffer.from(part as Uint8Array));
  }
  return Buffer.concat(parts);
}

export async function loadPdf(bytes: Buffer): Promise<PDFDocument> {
  let pdf: PDFDocument;
  try {
    pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (error) {
    throw error instanceof EncryptedPDFError
      ? ingestionErrors.encrypted()
      : ingestionErrors.unreadable('a PDF');
  }
  const pageCount = pdf.getPageCount();
  if (pageCount === 0) throw ingestionErrors.noText();
  if (pageCount > INGESTION.MAX_PAGES) throw ingestionErrors.tooManyPages(pageCount);
  return pdf;
}

export type PageRange = { firstPage: number; lastPage: number };

export function pageRanges(pageCount: number): PageRange[] {
  const ranges: PageRange[] = [];
  for (let first = 1; first <= pageCount; first += INGESTION.PAGES_PER_BATCH) {
    ranges.push({
      firstPage: first,
      lastPage: Math.min(first + INGESTION.PAGES_PER_BATCH - 1, pageCount),
    });
  }
  return ranges;
}

// Copies a few pages into a small standalone PDF, so each model request stays small and every
// page keeps its original page number. Built just before it is sent, so a long document is
// never held in memory as hundreds of copies.
export async function extractPages(pdf: PDFDocument, range: PageRange): Promise<PageBatch> {
  const indices = [];
  for (let page = range.firstPage; page <= range.lastPage; page++) indices.push(page - 1);
  const batch = await PDFDocument.create();
  for (const page of await batch.copyPages(pdf, indices)) batch.addPage(page);
  return { ...range, pdfBase64: Buffer.from(await batch.save()).toString('base64') };
}
