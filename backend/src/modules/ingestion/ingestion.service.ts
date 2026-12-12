import {
  activateVersion,
  failVersion,
  getVersionForProcessing,
  markVersionProcessing,
  type VersionForProcessing,
} from '@modules/documents';
import type { ClaimedJob, JobHandler } from '@modules/jobs';
import { deleteChunksForVersion, insertChunks, type NewChunk } from '@modules/retrieval';
import { CHUNKING, INGESTION } from '@shared/config/constants';
import { config } from '@shared/config/env';
import { embedTexts } from '@shared/llm/embeddings';
import { completeJson } from '@shared/llm/language-model';
import {
  SUMMARY_INSTRUCTIONS,
  summaryRequest,
  summarySchema,
} from '@shared/llm/prompts/summary.prompt';
import { logger } from '@shared/logger/logger';
import { fileStorage } from '@shared/storage/file-storage';
import { chunkMarkdownPages, type PageText, type TextChunk } from '@utils/markdown-chunker';
import { extractDocument, type ExtractedDocument } from './extractors';
import { failureReason, ingestionErrors } from './ingestion.errors';
import { readStream } from './pdf-pages';

// Ingestion of one version: extract (PDFs are transcribed) → chunk → embed → store (inactive) → summarize →
// activate. Safe to re-run: it starts by removing whatever a previous attempt left behind, and
// nothing is searchable until the activation transaction commits.

type Summary = { summary: string | null; suggestedQuestions: string[] };

// The heading and document name give a chunk's vector the context its text may lack
// ("Total: 4,210" means little without "2023 tax assessment — Property tax").
function embeddingInput(documentName: string, chunk: TextChunk): string {
  const context = chunk.heading ? `${documentName} — ${chunk.heading}` : documentName;
  return `${context}\n\n${chunk.text}`;
}

async function storeChunks(
  version: VersionForProcessing,
  chunks: TextChunk[],
  locate: ExtractedDocument['locate'],
): Promise<void> {
  const embeddings = await embedTexts(
    chunks.map((chunk) => embeddingInput(version.documentName, chunk)),
  );
  const records: NewChunk[] = chunks.map((chunk, index) => ({
    userId: version.userId,
    documentId: version.documentId,
    versionId: version.versionId,
    versionNumber: version.versionNumber,
    documentName: version.documentName,
    chunkIndex: index,
    pageStart: chunk.pageStart,
    pageEnd: chunk.pageEnd,
    location: locate(chunk.pageStart, chunk.pageEnd),
    heading: chunk.heading,
    text: chunk.text,
    embedding: embeddings[index] ?? [],
  }));
  await insertChunks(records);
}

// A summary is a convenience: if it fails, the document is still usable without one.
async function summarize(documentName: string, pages: PageText[]): Promise<Summary> {
  const text = pages.map((page) => page.markdown).join('\n\n');
  try {
    const result = await completeJson({
      model: config.llm.chatModel,
      instructions: SUMMARY_INSTRUCTIONS,
      input: summaryRequest(documentName, text.slice(0, INGESTION.SUMMARY_INPUT_MAX_CHARS)),
      maxOutputTokens: INGESTION.SUMMARY_MAX_OUTPUT_TOKENS,
      schemaName: 'document_summary',
      schema: summarySchema,
    });
    const questions = result.suggestedQuestions.map((question) => question.trim());
    return {
      summary: result.summary.trim() || null,
      suggestedQuestions: questions.filter(Boolean).slice(0, INGESTION.SUGGESTED_QUESTIONS),
    };
  } catch (error) {
    logger.warn({ err: error }, 'Document summary failed; continuing without one');
    return { summary: null, suggestedQuestions: [] };
  }
}

async function ingestVersion(version: VersionForProcessing): Promise<void> {
  const { userId, documentId, versionId } = version;
  await markVersionProcessing(version);
  const bytes = await readStream((await fileStorage.read(version.storageKey)).body);
  const { units: pages, pageCount, locate } = await extractDocument(bytes, version.mimeType);
  const textLength = pages.reduce((total, page) => total + page.markdown.length, 0);
  const chunks = chunkMarkdownPages(pages, {
    targetChars: CHUNKING.TARGET_CHARS,
    maxChars: CHUNKING.MAX_CHARS,
    overlapMaxChars: CHUNKING.OVERLAP_MAX_CHARS,
  });
  if (textLength < INGESTION.MIN_TEXT_CHARS || !chunks.length) throw ingestionErrors.noText();

  // Leftovers of an earlier, interrupted attempt would collide with (or duplicate) these.
  await deleteChunksForVersion(userId, versionId);
  await storeChunks(version, chunks, locate);
  const summary = await summarize(version.documentName, pages);
  const activated = await activateVersion({
    userId,
    documentId,
    versionId,
    pageCount,
    ...summary,
  });
  // Deleted while it was being processed: its chunks must not outlive it.
  if (!activated) await deleteChunksForVersion(userId, versionId);
  logger.info({ documentId, versionId, chunks: chunks.length, activated }, 'Version processed');
}

export const ingestVersionHandler: JobHandler = {
  async run(job: ClaimedJob) {
    const version = await getVersionForProcessing(job.userId, job.versionId);
    // Deleted, or already finished by an earlier attempt: nothing to do.
    if (!version || version.status === 'ready' || version.status === 'superseded') return;
    await ingestVersion(version);
  },

  async onFinalFailure(job: ClaimedJob, error: unknown) {
    await deleteChunksForVersion(job.userId, job.versionId);
    await failVersion({
      userId: job.userId,
      documentId: job.documentId,
      versionId: job.versionId,
      reason: failureReason(error),
    });
  },
};
