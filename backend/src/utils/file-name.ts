// Unicode "Cc" = control characters (newlines, tabs, NUL…), which have no place in a name.
const CONTROL_CHARACTERS = /\p{Cc}/gu;
const FALLBACK_NAME = 'Untitled document';

// A user-supplied file name, made safe to store and display. It is never used to build a
// storage path: storage keys are generated IDs.
export function toDisplayFileName(rawName: string, maxLength: number): string {
  const baseName = rawName.split(/[/\\]/).pop() ?? '';
  const cleaned = baseName.replace(CONTROL_CHARACTERS, '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return FALLBACK_NAME;
  if (cleaned.length <= maxLength) return cleaned;

  // Keep the extension visible when shortening.
  const dot = cleaned.lastIndexOf('.');
  const extension = dot > 0 && cleaned.length - dot <= 10 ? cleaned.slice(dot) : '';
  return `${cleaned.slice(0, maxLength - extension.length - 1)}…${extension}`;
}
