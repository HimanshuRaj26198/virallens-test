// Finds citation markers like [2], [1][3] or [1, 4] in model output. Pure: no app imports.

const MARKER_GROUP = /\[(\d{1,3}(?:\s*,\s*\d{1,3})*)\]/g;

// Every marker number in the text, in order of first appearance, without duplicates.
export function extractCitationMarkers(text: string): number[] {
  const seen = new Set<number>();
  for (const match of text.matchAll(MARKER_GROUP)) {
    for (const value of (match[1] ?? '').split(',')) seen.add(Number(value.trim()));
  }
  return [...seen];
}
