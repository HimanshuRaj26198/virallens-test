"use client";

import { useMutation } from "@tanstack/react-query";
import { fetchDocumentFile } from "../documents.api";

type DownloadTarget = { documentId: string; name: string };

// Saves the owner's original file. It is fetched through our API (owner only) and handed to the
// browser as a local download, so storage is never linked to directly.
export function useDownloadDocument() {
  return useMutation({
    mutationFn: async ({ documentId, name }: DownloadTarget) => {
      const bytes = await fetchDocumentFile(documentId);
      const url = URL.createObjectURL(new Blob([bytes]));
      const link = window.document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
      // Revoked on the next tick, once the browser has started the download.
      setTimeout(() => URL.revokeObjectURL(url), 0);
    },
  });
}
