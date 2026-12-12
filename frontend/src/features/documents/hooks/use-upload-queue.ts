"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";
import { isApiError } from "@/lib/api-client";
import { UPLOAD_LIMITS } from "@/lib/constants";
import { documentKeys, uploadDocument } from "../documents.api";
import { validateUploadFile } from "../documents.validation";

export type QueuedUploadStatus = "waiting" | "uploading" | "done" | "failed";

export type QueuedUpload = {
  id: number;
  name: string;
  status: QueuedUploadStatus;
  error: string | null;
};

const UPLOAD_FAILED_MESSAGE = "Upload failed. Please try again.";

function tooManyFilesMessage(count: number): string {
  return `${count} files were chosen; up to ${UPLOAD_LIMITS.MAX_FILES_PER_BATCH} can be uploaded at once. The rest were skipped.`;
}

// Uploads several files one after another, each to the normal single-file endpoint. One at a
// time keeps server memory flat and stays inside the upload rate limit; a file that fails (or
// isn't supported) doesn't stop the others. The vault list refreshes after each upload.
export function useUploadQueue() {
  const queryClient = useQueryClient();
  const [items, setItems] = useState<QueuedUpload[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const pending = useRef<{ id: number; file: File }[]>([]);
  const running = useRef(false);
  const nextId = useRef(1);

  const update = useCallback((id: number, changes: Partial<QueuedUpload>) => {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...changes } : item)));
  }, []);

  const drain = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    for (let next = pending.current.shift(); next; next = pending.current.shift()) {
      update(next.id, { status: "uploading" });
      try {
        await uploadDocument(next.file);
        update(next.id, { status: "done" });
        await queryClient.invalidateQueries({ queryKey: documentKeys.all });
      } catch (error) {
        const message = isApiError(error) ? error.message : UPLOAD_FAILED_MESSAGE;
        update(next.id, { status: "failed", error: message });
      }
    }
    running.current = false;
  }, [queryClient, update]);

  const addFiles = useCallback(
    (files: File[]) => {
      if (!files.length) return;
      const accepted = files.slice(0, UPLOAD_LIMITS.MAX_FILES_PER_BATCH);
      setNotice(files.length > accepted.length ? tooManyFilesMessage(files.length) : null);
      const added = accepted.map((file) => {
        const problem = validateUploadFile(file);
        const item: QueuedUpload = {
          id: nextId.current++,
          name: file.name,
          status: problem ? "failed" : "waiting",
          error: problem,
        };
        if (!problem) pending.current.push({ id: item.id, file });
        return item;
      });
      // Finished uploads from an earlier batch make way for the new one.
      setItems((current) => [
        ...current.filter((item) => item.status === "waiting" || item.status === "uploading"),
        ...added,
      ]);
      void drain();
    },
    [drain],
  );

  const clearFinished = useCallback(() => {
    setItems((current) =>
      current.filter((item) => item.status === "waiting" || item.status === "uploading"),
    );
    setNotice(null);
  }, []);

  const isUploading = items.some(
    (item) => item.status === "waiting" || item.status === "uploading",
  );
  return { items, notice, isUploading, addFiles, clearFinished };
}
