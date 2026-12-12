import type { RetrievedChunk } from '@modules/retrieval';
import { ANSWER_TEXT, CHAT_LIMITS, NOT_FOUND_SENTINEL } from '@shared/config/constants';
import { extractCitationMarkers } from '@utils/citation-markers';
import type { AnswerOutcome, Citation } from './chat.types';

export type VerifiedAnswer = {
  outcome: AnswerOutcome;
  content: string;
  citations: Omit<Citation, 'sourceDeleted'>[];
  // Why an answer was rejected, for logs only.
  rejection?: 'no_citations' | 'unknown_marker';
};

// Chunks are stored as Markdown; the quoted passage is shown as plain text, so headings marks,
// bold marks and table syntax are turned into readable separators first.
function plainText(markdown: string): string {
  return markdown
    .split('\n')
    .filter((line) => !/^\s*\|?\s*:?-{2,}[-|:\s]*$/.test(line))
    .map((line) =>
      line
        .replace(/^\s*#{1,6}\s+/, '')
        .replace(/\*\*/g, '')
        .replace(/^\s*\|\s*|\s*\|\s*$/g, '')
        .replace(/\s*\|\s*/g, ' · '),
    )
    .join(' ');
}

function snippetOf(text: string): string {
  const max = CHAT_LIMITS.CITATION_SNIPPET_MAX_CHARS;
  const flat = plainText(text).replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max / 2))}…`;
}

function toCitation(marker: number, chunk: RetrievedChunk): VerifiedAnswer['citations'][number] {
  return {
    marker,
    documentId: chunk.documentId,
    documentName: chunk.documentName,
    versionNumber: chunk.versionNumber,
    pageStart: chunk.pageStart,
    pageEnd: chunk.pageEnd,
    location: chunk.location,
    snippet: snippetOf(chunk.text),
  };
}

function failed(rejection: VerifiedAnswer['rejection']): VerifiedAnswer {
  return { outcome: 'failed', content: ANSWER_TEXT.FAILED, citations: [], rejection };
}

// The server-side check that makes "every answer shows where it came from" true regardless of
// what the model did: an answer counts only if it cites at least one source and every marker
// it uses points at a chunk we actually retrieved for this question. Anything else is not shown.
export function verifyAnswer(draft: string, sources: RetrievedChunk[]): VerifiedAnswer {
  const text = draft.trim();
  const markers = extractCitationMarkers(text);
  if (text === NOT_FOUND_SENTINEL || (text.startsWith(NOT_FOUND_SENTINEL) && !markers.length)) {
    return { outcome: 'not_found', content: ANSWER_TEXT.NOT_FOUND, citations: [] };
  }
  if (!markers.length) return failed('no_citations');
  const citations = [];
  for (const marker of markers) {
    const chunk = sources[marker - 1];
    if (!chunk) return failed('unknown_marker');
    citations.push(toCitation(marker, chunk));
  }
  return { outcome: 'answered', content: text, citations };
}

// Holds back the start of the stream while it could still be the not-found sentinel, so the
// user never sees "NOT_FO…" flash up before it is replaced.
export function createSentinelGuard(emit: (text: string) => void) {
  let buffered = '';
  let released = false;
  return (delta: string) => {
    if (released) {
      emit(delta);
      return;
    }
    buffered += delta;
    const start = buffered.trimStart();
    if (start.length < NOT_FOUND_SENTINEL.length && NOT_FOUND_SENTINEL.startsWith(start)) return;
    if (start.startsWith(NOT_FOUND_SENTINEL)) return;
    released = true;
    emit(buffered);
  };
}
