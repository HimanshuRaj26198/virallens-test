import { UPLOAD_LIMITS } from "@/lib/constants";
import { formatBytes } from "@/utils/format";

// Quick client-side check for instant feedback. The backend re-checks the real file bytes.
export function validateUploadFile(file: File): string | null {
  const name = file.name.toLowerCase();
  const typeAccepted = (UPLOAD_LIMITS.ACCEPTED_MIME_TYPES as readonly string[]).includes(file.type);
  const extensionAccepted = UPLOAD_LIMITS.ACCEPTED_EXTENSIONS.some((ext) => name.endsWith(ext));
  if (!typeAccepted && !extensionAccepted) {
    return `"${file.name}" isn't a PDF. Only PDF files are supported right now.`;
  }
  if (file.size === 0) return `"${file.name}" is empty.`;
  if (file.size > UPLOAD_LIMITS.MAX_FILE_BYTES) {
    return `"${file.name}" is ${formatBytes(file.size)}. Files can be up to ${formatBytes(UPLOAD_LIMITS.MAX_FILE_BYTES)}.`;
  }
  return null;
}
