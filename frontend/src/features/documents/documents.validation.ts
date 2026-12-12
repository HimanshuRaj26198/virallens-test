import { UPLOAD_LIMITS } from "@/lib/constants";
import { formatBytes } from "@/utils/format";

// Quick client-side check for instant feedback. The backend re-checks the real file bytes.
export function validateUploadFile(file: File): string | null {
  const name = file.name.toLowerCase();
  if (!UPLOAD_LIMITS.ACCEPTED_EXTENSIONS.some((extension) => name.endsWith(extension))) {
    return `"${file.name}" isn't a supported file type. Upload ${UPLOAD_LIMITS.ACCEPTED_TYPES_TEXT} files.`;
  }
  if (file.size === 0) return `"${file.name}" is empty.`;
  if (file.size > UPLOAD_LIMITS.MAX_FILE_BYTES) {
    return `"${file.name}" is ${formatBytes(file.size)}. Files can be up to ${formatBytes(UPLOAD_LIMITS.MAX_FILE_BYTES)}.`;
  }
  return null;
}
