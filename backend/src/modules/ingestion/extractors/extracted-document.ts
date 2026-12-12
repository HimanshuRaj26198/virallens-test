import { INGESTION } from '@shared/config/constants';
import type { PageText } from '@utils/markdown-chunker';
import { ingestionErrors } from '../ingestion.errors';

// What every extractor returns: the document as numbered units of Markdown (pages of a PDF;
// sections, sheet row blocks or slides otherwise), ready for the chunker.
export type ExtractedDocument = {
  units: PageText[];
  // Real pages only: null for formats that have none.
  pageCount: number | null;
  // How a citation names where a chunk (units start..end) is: null means "use page numbers".
  locate: (start: number, end: number) => string | null;
};

// Shared limits for formats without pages, checked before anything is embedded.
export function assertWithinLimits(units: PageText[]): void {
  if (units.length > INGESTION.MAX_UNITS) throw ingestionErrors.tooLarge();
  const characters = units.reduce((total, unit) => total + unit.markdown.length, 0);
  if (characters > INGESTION.MAX_EXTRACTED_CHARS) throw ingestionErrors.tooLarge();
}

// Bytes of a text file as a string: UTF-8 when valid (a BOM is dropped), otherwise Windows-1252,
// which is what Excel writes for "CSV" on most Western-language Windows installs.
export function decodeText(bytes: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

export function spanLabel(first: string, last: string): string {
  return first === last ? first : `${first} – ${last}`;
}
