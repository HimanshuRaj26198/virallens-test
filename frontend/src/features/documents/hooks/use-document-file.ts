"use client";

import { useQuery } from "@tanstack/react-query";
import { documentKeys, fetchDocumentFile } from "../documents.api";

// The original PDF, for the preview. Dropped from the cache as soon as the preview closes, so
// file bytes don't linger in memory.
export function useDocumentFile(documentId: string) {
  return useQuery({
    queryKey: documentKeys.file(documentId),
    queryFn: ({ signal }) => fetchDocumentFile(documentId, signal),
    staleTime: Infinity,
    gcTime: 0,
  });
}
