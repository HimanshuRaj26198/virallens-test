import { apiRequest, apiRequestBytes } from "@/lib/api-client";
import { DOCUMENTS_PAGE_SIZE, UPLOAD_LIMITS } from "@/lib/constants";
import { QUERY_ROOTS } from "@/lib/query-client";
import type { Paginated } from "@/types/api";
import type { DocumentSummary } from "./documents.types";

export const documentKeys = {
  all: [QUERY_ROOTS.documents] as const,
  list: [QUERY_ROOTS.documents, "list"] as const,
  file: (documentId: string) => [QUERY_ROOTS.documents, "file", documentId] as const,
};

function documentPath(documentId: string): string {
  return `/documents/${encodeURIComponent(documentId)}`;
}

function fileForm(file: File): FormData {
  const form = new FormData();
  form.append(UPLOAD_LIMITS.FILE_FIELD, file);
  return form;
}

export function listDocuments(signal?: AbortSignal): Promise<Paginated<DocumentSummary>> {
  return apiRequest<Paginated<DocumentSummary>>(
    `/documents?page=1&pageSize=${DOCUMENTS_PAGE_SIZE}`,
    { signal },
  );
}

export async function uploadDocument(file: File): Promise<DocumentSummary> {
  const result = await apiRequest<{ document: DocumentSummary }>("/documents", {
    method: "POST",
    body: fileForm(file),
  });
  return result.document;
}

export async function uploadNewVersion(input: {
  documentId: string;
  file: File;
}): Promise<DocumentSummary> {
  const result = await apiRequest<{ document: DocumentSummary }>(
    `${documentPath(input.documentId)}/versions`,
    { method: "POST", body: fileForm(input.file) },
  );
  return result.document;
}

export function deleteDocument(documentId: string): Promise<void> {
  return apiRequest<void>(documentPath(documentId), { method: "DELETE" });
}

export function fetchDocumentFile(documentId: string, signal?: AbortSignal): Promise<ArrayBuffer> {
  return apiRequestBytes(`${documentPath(documentId)}/file`, { signal });
}
