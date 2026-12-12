// Splits a Markdown document that has no pages (a Word file, a text file) into sections a
// citation can point to: at its top-level headings, or, when it has none, into parts of about
// `targetChars` at paragraph breaks. Tables never contain blank lines, so they are never split.

export type MarkdownSection = { title: string | null; markdown: string };

const HEADING_PATTERN = /^(#{1,6})\s+(.+?)\s*#*\s*$/;
const FENCE_PATTERN = /^\s*(```|~~~)/;

type Heading = { line: number; level: number; title: string };

function findHeadings(lines: string[]): Heading[] {
  const headings: Heading[] = [];
  let inFence = false;
  lines.forEach((line, index) => {
    if (FENCE_PATTERN.test(line)) inFence = !inFence;
    if (inFence) return;
    const match = HEADING_PATTERN.exec(line);
    if (match?.[1] && match[2]) {
      headings.push({ line: index, level: match[1].length, title: match[2] });
    }
  });
  return headings;
}

function splitIntoParts(markdown: string, targetChars: number): MarkdownSection[] {
  const parts: MarkdownSection[] = [];
  let current = '';
  for (const paragraph of markdown.split(/\n\s*\n/)) {
    if (current && current.length + paragraph.length > targetChars) {
      parts.push({ title: null, markdown: current.trim() });
      current = '';
    }
    current += `${paragraph}\n\n`;
  }
  if (current.trim()) parts.push({ title: null, markdown: current.trim() });
  return parts;
}

export function splitMarkdownSections(markdown: string, targetChars: number): MarkdownSection[] {
  const lines = markdown.split(/\r?\n/);
  const headings = findHeadings(lines);
  if (!headings.length) return splitIntoParts(markdown, targetChars);

  const topLevel = Math.min(...headings.map((heading) => heading.level));
  const starts = headings.filter((heading) => heading.level === topLevel);
  const sections: MarkdownSection[] = [];
  const preamble = lines
    .slice(0, starts[0]?.line ?? lines.length)
    .join('\n')
    .trim();
  if (preamble) sections.push({ title: null, markdown: preamble });
  starts.forEach((start, index) => {
    const end = starts[index + 1]?.line ?? lines.length;
    const text = lines.slice(start.line, end).join('\n').trim();
    if (text) sections.push({ title: start.title, markdown: text });
  });
  return sections;
}
