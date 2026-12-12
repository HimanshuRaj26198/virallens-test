import { isTag, isText, type ChildNode, type Element } from 'domhandler';
import { parseDocument } from 'htmlparser2';

// Turns simple HTML (as produced by mammoth from a Word file) into Markdown that the chunker
// understands: headings, paragraphs, lists and, above all, tables as Markdown tables, so every
// value stays next to its column header. Anything else is reduced to its text.

const SKIPPED_TAGS = new Set(['script', 'style', 'head', 'img', 'svg', 'noscript']);
const BLOCK_TAGS = new Set(['p', 'div', 'section', 'article', 'header', 'footer', 'li', 'pre']);
const HEADING_LEVELS: Record<string, number> = { h1: 1, h2: 2, h3: 3, h4: 4, h5: 5, h6: 6 };

function collapse(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

// The visible text inside a node, with line breaks only where <br> or blocks were.
function inlineText(node: ChildNode): string {
  if (isText(node)) return node.data;
  if (!isTag(node) || SKIPPED_TAGS.has(node.name)) return '';
  if (node.name === 'br') return '\n';
  const inner = node.children.map(inlineText).join('');
  if (node.name === 'strong' || node.name === 'b') {
    const text = collapse(inner);
    return text ? ` **${text}** ` : '';
  }
  return BLOCK_TAGS.has(node.name) ? `\n${inner}\n` : inner;
}

function cellText(cell: Element): string {
  return collapse(inlineText(cell).replace(/\*\*/g, '')).replace(/\|/g, '\\|');
}

function rowsOf(table: Element): Element[] {
  const rows: Element[] = [];
  const visit = (node: ChildNode) => {
    if (!isTag(node)) return;
    if (node.name === 'table' && node !== table) return; // nested tables stay inside a cell
    if (node.name === 'tr') rows.push(node);
    else node.children.forEach(visit);
  };
  table.children.forEach(visit);
  return rows;
}

function tableToMarkdown(table: Element): string {
  const grid = rowsOf(table).map((row) => {
    const cells: string[] = [];
    for (const cell of row.children) {
      if (!isTag(cell) || (cell.name !== 'td' && cell.name !== 'th')) continue;
      cells.push(cellText(cell));
      // A merged cell still occupies its columns, so the values after it stay aligned.
      const span = Number(cell.attribs.colspan ?? 1);
      for (let extra = 1; extra < Math.min(span, 50); extra += 1) cells.push('');
    }
    return cells;
  });
  const rows = grid.filter((cells) => cells.some(Boolean));
  if (!rows.length) return '';
  const width = Math.max(...rows.map((cells) => cells.length));
  const line = (cells: string[]) =>
    `| ${Array.from({ length: width }, (_, index) => cells[index] ?? '').join(' | ')} |`;
  const [header, ...body] = rows;
  return [line(header ?? []), `|${' --- |'.repeat(width)}`, ...body.map(line)].join('\n');
}

function listToMarkdown(list: Element, depth: number): string {
  const ordered = list.name === 'ol';
  const lines: string[] = [];
  let number = 1;
  for (const item of list.children) {
    if (!isTag(item) || item.name !== 'li') continue;
    const nested = item.children.filter(
      (child): child is Element => isTag(child) && (child.name === 'ul' || child.name === 'ol'),
    );
    const own = item.children.filter((child) => !nested.includes(child as Element));
    const text = collapse(own.map(inlineText).join(''));
    const bullet = ordered ? `${number}.` : '-';
    number += 1;
    if (text) lines.push(`${'  '.repeat(depth)}${bullet} ${text}`);
    for (const child of nested) lines.push(listToMarkdown(child, depth + 1));
  }
  return lines.join('\n');
}

function blocksOf(nodes: ChildNode[], out: string[]): void {
  let inline = '';
  const flushInline = () => {
    const text = inline.split('\n').map(collapse).filter(Boolean).join('\n');
    if (text) out.push(text);
    inline = '';
  };
  for (const node of nodes) {
    if (!isTag(node)) {
      if (isText(node)) inline += node.data;
      continue;
    }
    if (SKIPPED_TAGS.has(node.name)) continue;
    const level = HEADING_LEVELS[node.name];
    if (level) {
      flushInline();
      const text = collapse(inlineText(node).replace(/\*\*/g, ''));
      if (text) out.push(`${'#'.repeat(level)} ${text}`);
    } else if (node.name === 'table') {
      flushInline();
      const table = tableToMarkdown(node);
      if (table) out.push(table);
    } else if (node.name === 'ul' || node.name === 'ol') {
      flushInline();
      const list = listToMarkdown(node, 0);
      if (list) out.push(list);
    } else if (node.name === 'blockquote') {
      flushInline();
      const inner: string[] = [];
      blocksOf(node.children, inner);
      if (inner.length) out.push(inner.join('\n\n').replace(/^/gm, '> '));
    } else if (BLOCK_TAGS.has(node.name) || node.name === 'body' || node.name === 'html') {
      flushInline();
      blocksOf(node.children, out);
    } else {
      inline += inlineText(node);
    }
  }
  flushInline();
}

export function htmlToMarkdown(html: string): string {
  const document = parseDocument(html);
  const blocks: string[] = [];
  blocksOf(document.children, blocks);
  return blocks.join('\n\n');
}
