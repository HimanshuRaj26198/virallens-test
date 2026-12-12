import mammoth from 'mammoth';
import WordExtractor from 'word-extractor';
import { INGESTION } from '@shared/config/constants';
import { htmlToMarkdown } from '@utils/html-to-markdown';
import { splitMarkdownSections } from '@utils/markdown-sections';
import { ingestionErrors } from '../ingestion.errors';
import {
  assertWithinLimits,
  decodeText,
  spanLabel,
  type ExtractedDocument,
} from './extracted-document';

// Documents that flow as text (Word, plain text, Markdown) have no pages. They are cut into
// sections at their top-level headings ("Section “Payment terms”"), or into parts of similar
// size when they have none ("Part 3"), so a citation can still say where a passage is.

const TITLE_MAX_CHARS = 60;

function shortTitle(title: string): string {
  const flat = title.replace(/[*_`]/g, '').trim();
  return flat.length <= TITLE_MAX_CHARS ? flat : `${flat.slice(0, TITLE_MAX_CHARS - 1)}…`;
}

export function fromMarkdown(markdown: string): ExtractedDocument {
  const sections = splitMarkdownSections(markdown, INGESTION.SECTION_TARGET_CHARS);
  const labels = sections.map((section, index) =>
    section.title ? `Section “${shortTitle(section.title)}”` : `Part ${index + 1}`,
  );
  const units = sections.map((section, index) => ({
    pageNumber: index + 1,
    markdown: section.markdown,
  }));
  assertWithinLimits(units);
  return {
    units,
    pageCount: null,
    locate: (start, end) =>
      spanLabel(labels[start - 1] ?? `Part ${start}`, labels[end - 1] ?? `Part ${end}`),
  };
}

// Images are dropped (mammoth would otherwise inline them as base64); tables are kept.
export async function extractDocx(bytes: Buffer): Promise<ExtractedDocument> {
  let html: string;
  try {
    const result = await mammoth.convertToHtml(
      { buffer: bytes },
      { convertImage: mammoth.images.imgElement(() => Promise.resolve({ src: '' })) },
    );
    html = result.value;
  } catch {
    throw ingestionErrors.unreadable('a Word document');
  }
  return fromMarkdown(htmlToMarkdown(html));
}

// The old binary .doc format gives plain text only; table cells arrive tab-separated, so they
// are kept apart with " | " rather than run together.
export async function extractDoc(bytes: Buffer): Promise<ExtractedDocument> {
  let body: string;
  try {
    body = (await new WordExtractor().extract(bytes)).getBody();
  } catch {
    throw ingestionErrors.unreadable('a Word 97–2003 document');
  }
  const text = body
    .split('\n')
    .map((line) => line.replace(/\t+$/, '').replace(/\t/g, ' | '))
    .join('\n');
  return fromMarkdown(text);
}

export function extractPlainText(bytes: Buffer): ExtractedDocument {
  return fromMarkdown(decodeText(bytes).replace(/\r\n?/g, '\n'));
}
