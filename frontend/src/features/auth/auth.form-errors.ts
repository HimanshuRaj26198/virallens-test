import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { isApiError } from "@/lib/api-client";

const FALLBACK_MESSAGE = "Something went wrong. Please try again.";

// Puts server-side field errors on the matching inputs. Returns a message for the form-level
// alert when the error isn't about a specific field we show.
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): string | null {
  if (!isApiError(error)) return FALLBACK_MESSAGE;

  let matchedField = false;
  for (const detail of error.details) {
    const field = fields.find((name) => name === detail.field);
    if (field) {
      setError(field, { type: "server", message: detail.message });
      matchedField = true;
    }
  }
  return matchedField ? null : error.message;
}
