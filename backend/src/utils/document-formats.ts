import { listZipEntries, looksLikeZip, type ZipEntry } from './zip-entries';

// Every file type DocLens accepts, and how to recognise each one from its bytes. The extension
// says what the file claims to be; the bytes must agree, so a renamed file is rejected.

export const DOCUMENT_FORMATS = {
  pdf: { label: 'PDF', extensions: ['.pdf'], mimeType: 'application/pdf' },
  docx: {
    label: 'Word',
    extensions: ['.docx'],
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  doc: { label: 'Word 97–2003', extensions: ['.doc'], mimeType: 'application/msword' },
  xlsx: {
    label: 'Excel',
    extensions: ['.xlsx', '.xlsm'],
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  xls: { label: 'Excel 97–2003', extensions: ['.xls'], mimeType: 'application/vnd.ms-excel' },
  ods: {
    label: 'OpenDocument spreadsheet',
    extensions: ['.ods'],
    mimeType: 'application/vnd.oasis.opendocument.spreadsheet',
  },
  csv: { label: 'CSV', extensions: ['.csv'], mimeType: 'text/csv' },
  tsv: { label: 'TSV', extensions: ['.tsv'], mimeType: 'text/tab-separated-values' },
  pptx: {
    label: 'PowerPoint',
    extensions: ['.pptx'],
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  },
  txt: { label: 'Text', extensions: ['.txt'], mimeType: 'text/plain' },
  md: { label: 'Markdown', extensions: ['.md', '.markdown'], mimeType: 'text/markdown' },
} as const;

export type DocumentFormat = keyof typeof DOCUMENT_FORMATS;

export type FormatDetection =
  | { ok: true; format: DocumentFormat }
  | { ok: false; reason: 'unsupported' | 'mismatch' | 'archive_too_large' };

const PDF_SIGNATURE = Buffer.from('%PDF-');
// The PDF spec allows the header to appear anywhere in the first 1024 bytes.
const PDF_HEADER_SEARCH_BYTES = 1024;
// Legacy Office files (.doc, .xls) are OLE compound documents.
const OLE_SIGNATURE = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const TEXT_SAMPLE_BYTES = 64 * 1024;
// An OpenDocument file stores its type uncompressed at the start of the archive.
const ODS_MIME_SEARCH_BYTES = 120;

// The file inside the archive that only that kind of Office file has.
const ZIP_MARKERS: Partial<Record<DocumentFormat, string>> = {
  docx: 'word/document.xml',
  xlsx: 'xl/workbook.xml',
  pptx: 'ppt/presentation.xml',
  ods: 'content.xml',
};

export function isPdf(bytes: Buffer): boolean {
  return bytes.subarray(0, PDF_HEADER_SEARCH_BYTES).includes(PDF_SIGNATURE);
}

export function formatFromFileName(fileName: string): DocumentFormat | null {
  const name = fileName.toLowerCase();
  for (const [format, info] of Object.entries(DOCUMENT_FORMATS)) {
    if (info.extensions.some((extension) => name.endsWith(extension))) {
      return format as DocumentFormat;
    }
  }
  return null;
}

export function formatFromMimeType(mimeType: string): DocumentFormat | null {
  for (const [format, info] of Object.entries(DOCUMENT_FORMATS)) {
    if (info.mimeType === mimeType) return format as DocumentFormat;
  }
  return null;
}

// Text files must not contain NUL bytes (binary files nearly always do, and so does UTF-16).
function looksLikeText(bytes: Buffer): boolean {
  return !bytes.subarray(0, TEXT_SAMPLE_BYTES).includes(0);
}

function matchesZipFormat(format: DocumentFormat, bytes: Buffer, entries: ZipEntry[]): boolean {
  const marker = ZIP_MARKERS[format];
  if (!marker || !entries.some((entry) => entry.name === marker)) return false;
  if (format !== 'ods') return true;
  return bytes.subarray(0, ODS_MIME_SEARCH_BYTES).includes('opendocument.spreadsheet');
}

// Decides the format from the name, then checks that the bytes really are that format.
// `maxUncompressedBytes` caps what an archive may expand to, so a zip bomb is refused here.
export function detectDocumentFormat(
  fileName: string,
  bytes: Buffer,
  maxUncompressedBytes: number,
): FormatDetection {
  const format = formatFromFileName(fileName);
  if (!format) return { ok: false, reason: 'unsupported' };

  switch (format) {
    case 'pdf':
      return isPdf(bytes) ? { ok: true, format } : { ok: false, reason: 'mismatch' };
    case 'doc':
    case 'xls':
      return bytes.subarray(0, OLE_SIGNATURE.length).equals(OLE_SIGNATURE)
        ? { ok: true, format }
        : { ok: false, reason: 'mismatch' };
    case 'csv':
    case 'tsv':
    case 'txt':
    case 'md':
      return looksLikeText(bytes) ? { ok: true, format } : { ok: false, reason: 'mismatch' };
    case 'docx':
    case 'xlsx':
    case 'pptx':
    case 'ods': {
      const entries = looksLikeZip(bytes) ? listZipEntries(bytes) : null;
      if (!entries || !matchesZipFormat(format, bytes, entries)) {
        return { ok: false, reason: 'mismatch' };
      }
      const expanded = entries.reduce((total, entry) => total + entry.uncompressedSize, 0);
      return expanded > maxUncompressedBytes
        ? { ok: false, reason: 'archive_too_large' }
        : { ok: true, format };
    }
  }
}
