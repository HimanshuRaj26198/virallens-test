import { NonRetryableJobError } from '@modules/jobs';
import { INGESTION } from '@shared/config/constants';

// Failures caused by the file itself: retrying can't help, and the message is shown to the
// user as the reason their document failed, so it must be plain and actionable.
export class IngestionError extends NonRetryableJobError {}

export const ingestionErrors = {
  encrypted: () =>
    new IngestionError(
      'FILE_ENCRYPTED',
      'This file is password-protected. Remove the password and upload it again.',
    ),
  // `kind` names what the file was expected to be: "a PDF", "an Excel workbook"…
  unreadable: (kind: string) =>
    new IngestionError(
      'FILE_UNREADABLE',
      `This file could not be read as ${kind}. It may be damaged; try saving it again.`,
    ),
  tooManyPages: (pageCount: number) =>
    new IngestionError(
      'PDF_TOO_MANY_PAGES',
      `This PDF has ${pageCount} pages. The limit is ${INGESTION.MAX_PAGES} pages.`,
    ),
  tooLarge: () =>
    new IngestionError(
      'FILE_TOO_MUCH_TEXT',
      'This file holds more text than DocLens can process at once. Split it into smaller files and upload them separately.',
    ),
  noText: () =>
    new IngestionError(
      'FILE_NO_TEXT',
      'No readable text was found in this file, so there is nothing to answer questions from.',
    ),
};

export const GENERIC_FAILURE_REASON =
  'Processing failed after several attempts. Please try uploading the file again.';

export function failureReason(error: unknown): string {
  return error instanceof IngestionError ? error.message : GENERIC_FAILURE_REASON;
}
