import { isTag, isText, type ChildNode, type Element } from 'domhandler';
import { parseDocument } from 'htmlparser2';
import JSZip from 'jszip';
import { ingestionErrors } from '../ingestion.errors';
import { assertWithinLimits, type ExtractedDocument } from './extracted-document';

// A PowerPoint file (.pptx) is a ZIP of XML files, one per slide. Each slide becomes one unit:
// its title as a heading, its text in reading order, and its tables as Markdown tables.
// Slides are taken in presentation order, which isn't always the order of the file names.

const TITLE_PLACEHOLDERS = new Set(['title', 'ctrTitle']);

function parseXml(xml: string) {
  return parseDocument(xml, { xmlMode: true }).children;
}

function findAll(nodes: ChildNode[], name: string, out: Element[] = []): Element[] {
  for (const node of nodes) {
    if (!isTag(node)) continue;
    if (node.name === name) out.push(node);
    findAll(node.children, name, out);
  }
  return out;
}

function textOf(node: ChildNode): string {
  if (isText(node)) return node.data;
  if (!isTag(node)) return '';
  return node.children.map(textOf).join('');
}

function paragraphText(paragraph: Element): string {
  return findAll(paragraph.children, 'a:t').map(textOf).join('').replace(/\s+/g, ' ').trim();
}

function tableMarkdown(table: Element): string {
  const rows = findAll(table.children, 'a:tr').map((row) =>
    findAll(row.children, 'a:tc').map((cell) =>
      findAll(cell.children, 'a:p')
        .map(paragraphText)
        .filter(Boolean)
        .join(' ')
        .replace(/\|/g, '\\|'),
    ),
  );
  const width = Math.max(0, ...rows.map((cells) => cells.length));
  if (!width) return '';
  const line = (cells: string[]) =>
    `| ${Array.from({ length: width }, (_, index) => cells[index] ?? '').join(' | ')} |`;
  const [header, ...body] = rows;
  return [line(header ?? []), `|${' --- |'.repeat(width)}`, ...body.map(line)].join('\n');
}

function isTitleShape(shape: Element): boolean {
  return findAll(shape.children, 'p:ph').some((placeholder) =>
    TITLE_PLACEHOLDERS.has(placeholder.attribs.type ?? ''),
  );
}

// Walks the slide in document order: tables are emitted whole, other paragraphs as lines.
function slideBlocks(nodes: ChildNode[], out: string[]): void {
  for (const node of nodes) {
    if (!isTag(node)) continue;
    if (node.name === 'a:tbl') {
      const table = tableMarkdown(node);
      if (table) out.push(table);
    } else if (node.name === 'p:sp' && isTitleShape(node)) {
      continue; // the title is used as the slide's heading instead
    } else if (node.name === 'a:p') {
      const text = paragraphText(node);
      if (text) out.push(text);
    } else {
      slideBlocks(node.children, out);
    }
  }
}

function slideMarkdown(xml: string, slideNumber: number): string {
  const nodes = parseXml(xml);
  const title = findAll(nodes, 'p:sp')
    .filter(isTitleShape)
    .map((shape) => findAll(shape.children, 'a:p').map(paragraphText).filter(Boolean).join(' '))
    .find(Boolean);
  const blocks: string[] = [];
  slideBlocks(nodes, blocks);
  const heading = `## Slide ${slideNumber}${title ? `: ${title}` : ''}`;
  return blocks.length || title ? [heading, ...blocks].join('\n\n') : '';
}

// Slide files in presentation order, from presentation.xml and its relationships file.
async function slidePaths(zip: JSZip): Promise<string[]> {
  const presentation = await zip.file('ppt/presentation.xml')?.async('string');
  const relationships = await zip.file('ppt/_rels/presentation.xml.rels')?.async('string');
  if (!presentation || !relationships) return [];
  const targets = new Map(
    findAll(parseXml(relationships), 'Relationship').map((relationship) => [
      relationship.attribs.Id ?? '',
      relationship.attribs.Target ?? '',
    ]),
  );
  return findAll(parseXml(presentation), 'p:sldId')
    .map((slide) => targets.get(slide.attribs['r:id'] ?? '') ?? '')
    .filter((target) => target.startsWith('slides/') || target.startsWith('/ppt/slides/'))
    .map((target) => (target.startsWith('/') ? target.slice(1) : `ppt/${target}`));
}

export async function extractPresentation(bytes: Buffer): Promise<ExtractedDocument> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    throw ingestionErrors.unreadable('a PowerPoint presentation');
  }
  const paths = await slidePaths(zip);
  if (!paths.length) throw ingestionErrors.unreadable('a PowerPoint presentation');

  const units = [];
  for (const [index, path] of paths.entries()) {
    const xml = await zip.file(path)?.async('string');
    const markdown = xml ? slideMarkdown(xml, index + 1) : '';
    if (markdown) units.push({ pageNumber: index + 1, markdown });
  }
  assertWithinLimits(units);
  return {
    units,
    pageCount: null,
    locate: (start, end) => (start === end ? `Slide ${start}` : `Slides ${start}–${end}`),
  };
}
