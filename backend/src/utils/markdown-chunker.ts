// Splits transcribed Markdown pages into chunks for retrieval. Pure: no I/O, no app imports.
//
// - A Markdown table is never split mid-row. A table too big for one chunk is split between
//   rows, and every part repeats the header row, so each part still reads as a table.
// - Every chunk records the pages it came from.
// - Headings start a new chunk once the current one has some substance, so chunks follow the
//   document's sections; the nearest heading travels with each chunk as context.

export type PageText = { pageNumber: number; markdown: string };

export type TextChunk = {
  text: string;
  pageStart: number;
  pageEnd: number;
  // The section heading the chunk falls under, if any.
  heading: string | null;
};

export type ChunkingOptions = {
  targetChars: number;
  maxChars: number;
  overlapMaxChars: number;
};

type BlockKind = 'heading' | 'table' | 'text';
type Block = { kind: BlockKind; text: string; page: number };
type Part = Block & { overlap?: boolean };

const TABLE_LINE = /^\s*\|/;
const HEADING_LINE = /^#{1,6}\s+\S/;
const TABLE_SEPARATOR = /^\s*\|?\s*:?-{2,}/;
const SENTENCE_BREAK = /(?<=[.!?])\s+/;
// A heading only starts a new chunk if the current one is at least this share of the target.
const SECTION_BREAK_RATIO = 0.4;

function pageBlocks({ pageNumber, markdown }: PageText): Block[] {
  const blocks: Block[] = [];
  let lines: string[] = [];
  let kind: BlockKind = 'text';
  const flush = () => {
    const text = lines.join('\n').trim();
    if (text) blocks.push({ kind, text, page: pageNumber });
    lines = [];
  };
  for (const line of markdown.split(/\r?\n/)) {
    const lineKind: BlockKind | 'blank' = !line.trim()
      ? 'blank'
      : TABLE_LINE.test(line)
        ? 'table'
        : HEADING_LINE.test(line)
          ? 'heading'
          : 'text';
    if (lineKind === 'blank' || lineKind === 'heading' || lineKind !== kind) flush();
    if (lineKind === 'blank') continue;
    kind = lineKind;
    lines.push(line);
    if (lineKind === 'heading') flush();
  }
  flush();
  return blocks;
}

function splitTable(block: Block, maxChars: number): Block[] {
  const lines = block.text.split('\n');
  const hasHeader = lines.length > 2 && TABLE_SEPARATOR.test(lines[1] ?? '');
  const header = hasHeader ? lines.slice(0, 2).join('\n') : '';
  const rows = hasHeader ? lines.slice(2) : lines;
  const parts: Block[] = [];
  let current: string[] = [];
  let size = header.length;
  const flush = () => {
    if (!current.length) return;
    const body = current.join('\n');
    parts.push({ ...block, text: header ? `${header}\n${body}` : body });
    current = [];
    size = header.length;
  };
  for (const row of rows) {
    // A single row longer than the limit still stays whole: splitting it would break the table.
    if (current.length && size + row.length + 1 > maxChars) flush();
    current.push(row);
    size += row.length + 1;
  }
  flush();
  return parts;
}

function splitText(block: Block, { targetChars, maxChars }: ChunkingOptions): Block[] {
  const parts: Block[] = [];
  let current = '';
  for (const sentence of block.text.split(SENTENCE_BREAK)) {
    if (current && current.length + sentence.length + 1 > targetChars) {
      parts.push({ ...block, text: current });
      current = '';
    }
    // A "sentence" with no punctuation at all (e.g. a long list) is cut at the hard limit.
    for (let start = 0; start < sentence.length; start += maxChars) {
      const piece = sentence.slice(start, start + maxChars);
      current = current ? `${current} ${piece}` : piece;
      if (current.length >= maxChars) {
        parts.push({ ...block, text: current });
        current = '';
      }
    }
  }
  if (current) parts.push({ ...block, text: current });
  return parts;
}

function fitBlock(block: Block, options: ChunkingOptions): Block[] {
  if (block.text.length <= options.maxChars) return [block];
  return block.kind === 'table' ? splitTable(block, options.maxChars) : splitText(block, options);
}

class ChunkBuilder {
  readonly chunks: TextChunk[] = [];
  private parts: Part[] = [];
  private size = 0;
  private heading: string | null = null;
  private chunkHeading: string | null = null;

  constructor(private readonly options: ChunkingOptions) {}

  private hasContent(): boolean {
    return this.parts.some((part) => !part.overlap && part.kind !== 'heading');
  }

  add(block: Block): void {
    if (block.kind === 'heading') {
      // A new section: the previous section's last paragraph is not carried into it.
      if (this.size >= this.options.targetChars * SECTION_BREAK_RATIO) this.flush(false);
      this.heading = block.text.replace(/^#+\s*/, '');
      if (!this.hasContent()) this.chunkHeading = this.heading;
    }
    for (const piece of fitBlock(block, this.options)) {
      if (this.hasContent() && this.size + piece.text.length > this.options.targetChars) {
        this.flush();
      }
      if (!this.parts.length) this.chunkHeading = this.heading;
      this.parts.push(piece);
      this.size += piece.text.length + 2;
    }
  }

  flush(carryOverlap = true): void {
    if (!this.hasContent()) return;
    const pages = this.parts.map((part) => part.page);
    this.chunks.push({
      text: this.parts.map((part) => part.text).join('\n\n'),
      pageStart: Math.min(...pages),
      pageEnd: Math.max(...pages),
      heading: this.chunkHeading,
    });
    const last = this.parts[this.parts.length - 1];
    const carry =
      carryOverlap &&
      last &&
      last.kind === 'text' &&
      last.text.length <= this.options.overlapMaxChars
        ? [{ ...last, overlap: true }]
        : [];
    this.parts = carry;
    this.size = carry.reduce((total, part) => total + part.text.length + 2, 0);
    this.chunkHeading = this.heading;
  }
}

export function chunkMarkdownPages(pages: PageText[], options: ChunkingOptions): TextChunk[] {
  const builder = new ChunkBuilder(options);
  for (const page of pages) {
    for (const block of pageBlocks(page)) builder.add(block);
  }
  builder.flush();
  return builder.chunks;
}
