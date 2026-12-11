import { apiRequest } from "@/lib/api-client";
import { DOCUMENTS_PAGE_SIZE, UPLOAD_LIMITS } from "@/lib/constants";
import type { Paginated } from "@/types/api";
import type { DocumentSummary } from "./documents.types";

export const documentKeys = {
  all: ["documents"] as const,
  list: ["documents", "list"] as const,
};

export function listDocuments(signal?: AbortSignal): Promise<Paginated<DocumentSummary>> {
  return apiRequest<Paginated<DocumentSummary>>(
    `/documents?page=1&pageSize=${DOCUMENTS_PAGE_SIZE}`,
    { signal },
  );
}

export async function uploadDocument(file: File): Promise<DocumentSummary> {
  const form = new FormData();
  form.append(UPLOAD_LIMITS.FILE_FIELD, file);
  const result = await apiRequest<{ document: DocumentSummary }>("/documents", {
    method: "POST",
    body: form,
  });
  return result.document;
}

export function deleteDocument(documentId: string): Promise<void> {
  return apiRequest<void>(`/documents/${encodeURIComponent(documentId)}`, { method: "DELETE" });
}
