"use client";

import { useDocuments, useVault } from "@/features/documents";
import { PDF_MIME_TYPE } from "@/lib/constants";
import type { Citation } from "../chat.types";

export type CitationSource =
  | { state: "available"; open: () => void }
  | { state: "deleted" }
  | { state: "replaced"; activeVersion: number };

// Whether a citation can still be opened. The preview always shows the active version, so a
// citation from a replaced version is labelled as such instead of opening the wrong place.
export function useCitationSource(citation: Citation): CitationSource {
  const { data } = useDocuments();
  const { openPreview } = useVault();
  const document = data?.items.find((item) => item.id === citation.documentId);
  if (citation.sourceDeleted || (data && !document)) return { state: "deleted" };
  const activeVersion = document?.activeVersionNumber ?? null;
  if (activeVersion !== null && activeVersion !== citation.versionNumber) {
    return { state: "replaced", activeVersion };
  }
  return {
    state: "available",
    open: () =>
      openPreview({
        documentId: citation.documentId,
        name: citation.documentName,
        // Citations with a location come from files without pages; the rest are PDF pages.
        mimeType: document?.mimeType ?? (citation.location ? "" : PDF_MIME_TYPE),
        ...(citation.location
          ? { location: citation.location, excerpt: citation.snippet ?? undefined }
          : { page: citation.pageStart }),
      }),
  };
}

// Where the cited passage is: the sheet and rows, slide or section, or the PDF page(s).
export function locationLabel(
  citation: Pick<Citation, "pageStart" | "pageEnd" | "location">,
): string {
  if (citation.location) return citation.location;
  return citation.pageStart === citation.pageEnd
    ? `p. ${citation.pageStart}`
    : `pp. ${citation.pageStart}–${citation.pageEnd}`;
}
