"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DOCUMENT_POLL_INTERVAL_MS } from "@/lib/constants";
import { QUERY_ROOTS } from "@/lib/query-client";
import type { Paginated } from "@/types/api";
import { deleteDocument, documentKeys, listDocuments, uploadNewVersion } from "../documents.api";
import type { DocumentSummary } from "../documents.types";

const IN_PROGRESS = new Set(["uploaded", "processing"]);

export function isDocumentInProgress(document: DocumentSummary): boolean {
  return (
    IN_PROGRESS.has(document.status) ||
    (document.pendingVersion !== null && IN_PROGRESS.has(document.pendingVersion.status))
  );
}

// Polls only while something is still being processed, then stops.
function pollInterval(data: Paginated<DocumentSummary> | undefined): number | false {
  return data?.items.some(isDocumentInProgress) ? DOCUMENT_POLL_INTERVAL_MS : false;
}

export function useDocuments() {
  return useQuery({
    queryKey: documentKeys.list,
    queryFn: ({ signal }) => listDocuments(signal),
    refetchInterval: (query) => pollInterval(query.state.data),
  });
}

export function useUploadNewVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: uploadNewVersion,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: documentKeys.all }),
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteDocument,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: documentKeys.all });
      // Answers that quoted the document are redacted on the server: refetch conversations.
      await queryClient.invalidateQueries({ queryKey: [QUERY_ROOTS.threads] });
    },
  });
}
