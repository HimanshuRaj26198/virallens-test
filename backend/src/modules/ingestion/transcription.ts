import { config } from '@shared/config/env';
import { INGESTION } from '@shared/config/constants';
import { completeText } from '@shared/llm/language-model';
import {
  PAGE_MARKER_PATTERN,
  TRANSCRIPTION_INSTRUCTIONS,
  transcriptionRequest,
} from '@shared/llm/prompts/transcription.prompt';
import { logger } from '@shared/logger/logger';
import { mapWithConcurrency } from '@utils/concurrency';
import type { PageText } from '@utils/markdown-chunker';
import type { PDFDocument } from 'pdf-lib';
import { extractPages, pageRanges, type PageBatch } from './pdf-pages';

// Splits the model's Markdown on our page markers. A marker outside the batch's page range is
// treated as text, so the model can't move content to a page it wasn't on.
export function splitByPageMarkers(markdown: string, batch: PageBatch): PageText[] {
  const pages: PageText[] = [];
  let currentPage = batch.firstPage;
  let start = 0;
  let sawMarker = false;
  const push = (end: number) => {
    const text = markdown.slice(start, end).trim();
    if (text) pages.push({ pageNumber: currentPage, markdown: text });
  };
  for (const match of markdown.matchAll(PAGE_MARKER_PATTERN)) {
    const pageNumber = Number(match[1]);
    if (pageNumber < batch.firstPage || pageNumber > batch.lastPage) continue;
    push(match.index);
    currentPage = pageNumber;
    start = match.index + match[0].length;
    sawMarker = true;
  }
  push(markdown.length);
  if (!sawMarker && pages.length) {
    logger.warn({ firstPage: batch.firstPage }, 'Transcription had no page markers');
  }
  return pages;
}

async function transcribeBatch(batch: PageBatch): Promise<PageText[]> {
  const markdown = await completeText({
    model: config.llm.extractionModel,
    instructions: TRANSCRIPTION_INSTRUCTIONS,
    maxOutputTokens: INGESTION.TRANSCRIPTION_MAX_OUTPUT_TOKENS,
    input: [
      {
        role: 'user',
        content: [
          {
            type: 'input_file',
            filename: `pages-${batch.firstPage}-${batch.lastPage}.pdf`,
            file_data: `data:application/pdf;base64,${batch.pdfBase64}`,
          },
          { type: 'input_text', text: transcriptionRequest(batch.firstPage, batch.lastPage) },
        ],
      },
    ],
  });
  return splitByPageMarkers(markdown, batch);
}

// Transcribes the whole PDF a few batches at a time and returns the pages in document order.
export async function transcribePdf(pdf: PDFDocument): Promise<PageText[]> {
  const results = await mapWithConcurrency(
    pageRanges(pdf.getPageCount()),
    INGESTION.BATCH_CONCURRENCY,
    async (range) => transcribeBatch(await extractPages(pdf, range)),
  );
  return results.flat();
}
