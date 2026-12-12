"use client";

import { Spinner } from "@/components/ui/spinner";
import { isDocumentInProgress, useDocuments } from "@/features/documents";

// Answers only use documents that are ready, so say when some aren't yet.
export function ProcessingNotice() {
  const { data } = useDocuments();
  const processing = data?.items.filter(isDocumentInProgress).length ?? 0;
  if (!processing) return null;

  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-2xl bg-brand-50 px-4 py-2 text-sm text-brand-800 ring-1 ring-brand-100"
    >
      <Spinner className="size-4 shrink-0" />
      {processing === 1
        ? "1 document is still being processed. Answers won't include it until it's ready."
        : `${processing} documents are still being processed. Answers won't include them until they're ready.`}
    </p>
  );
}
