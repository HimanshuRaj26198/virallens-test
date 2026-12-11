// Only same-site paths are allowed as a post-login redirect. Rejects absolute URLs and
// protocol-relative tricks like "//evil.com" or "/\evil.com" (open-redirect protection).
export function getSafeRedirectPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/")) return null;
  if (value.startsWith("//") || value.startsWith("/\\")) return null;
  return value;
}
