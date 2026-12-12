import { DOCUMENT_FORMATS, formatFromMimeType } from '@utils/document-formats';
import { ingestionErrors } from '../ingestion.errors';
import { loadPdf } from '../pdf-pages';
import { transcribePdf } from '../transcription';
import type { ExtractedDocument } from './extracted-document';
import { extractPresentation } from './presentations';
import { extractCsv, extractTsv, extractWorkbook } from './spreadsheets';
import { extractDoc, extractDocx, extractPlainText } from './text-documents';

export type { ExtractedDocument } from './extracted-document';

// PDFs are read page by page by a vision model (scans and tables included). Every other format
// already holds its text, so it is read directly: faster, cheaper and exact.
async function extractPdf(bytes: Buffer): Promise<ExtractedDocument> {
  const pdf = await loadPdf(bytes);
  return { units: await transcribePdf(pdf), pageCount: pdf.getPageCount(), locate: () => null };
}

export async function extractDocument(bytes: Buffer, mimeType: string): Promise<ExtractedDocument> {
  const format = formatFromMimeType(mimeType);
  switch (format) {
    case 'pdf':
      return extractPdf(bytes);
    case 'docx':
      return extractDocx(bytes);
    case 'doc':
      return extractDoc(bytes);
    case 'xlsx':
    case 'xls':
    case 'ods':
      return extractWorkbook(bytes, `a ${DOCUMENT_FORMATS[format].label} file`);
    case 'csv':
      return extractCsv(bytes);
    case 'tsv':
      return extractTsv(bytes);
    case 'pptx':
      return extractPresentation(bytes);
    case 'txt':
    case 'md':
      return extractPlainText(bytes);
    case null:
      throw ingestionErrors.unreadable('a supported document');
  }
}
