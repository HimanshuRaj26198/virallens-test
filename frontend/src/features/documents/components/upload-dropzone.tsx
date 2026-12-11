"use client";

import { useId, useState, type DragEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { buttonStyles } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { UploadIcon } from "@/components/ui/icons";
import { isApiError } from "@/lib/api-client";
import { UPLOAD_LIMITS } from "@/lib/constants";
import { cn } from "@/utils/cn";
import { formatBytes } from "@/utils/format";
import { validateUploadFile } from "../documents.validation";
import { useUploadDocument } from "../hooks/use-documents";

const UPLOAD_FAILED_MESSAGE = "Upload failed. Please try again.";

// Drag-and-drop plus a real file input (keyboard and screen-reader friendly). Files are
// checked here for instant feedback; the backend checks them again.
export function UploadDropzone() {
  const inputId = useId();
  const hintId = useId();
  const [isDragging, setIsDragging] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const upload = useUploadDocument();

  function startUpload(file: File | undefined) {
    if (!file || upload.isPending) return;
    upload.reset();
    const problem = validateUploadFile(file);
    setClientError(problem);
    if (!problem) upload.mutate(file);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    startUpload(event.dataTransfer.files[0]);
  }

  const serverError = upload.error
    ? isApiError(upload.error)
      ? upload.error.message
      : UPLOAD_FAILED_MESSAGE
    : null;
  const error = clientError ?? serverError;

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "flex flex-col items-center rounded-3xl border-2 border-dashed bg-white px-6 py-10 text-center transition-colors",
          isDragging ? "border-brand-500 bg-brand-50" : "border-slate-300",
        )}
      >
        <span className="grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          {upload.isPending ? <Spinner className="size-6" /> : <UploadIcon className="size-6" />}
        </span>
        <p className="mt-4 font-semibold text-slate-900">
          {upload.isPending ? "Uploading…" : "Drag a PDF here, or"}
        </p>
        <label
          htmlFor={inputId}
          className={cn(
            buttonStyles({ variant: "primary", size: "sm" }),
            "mt-3 cursor-pointer focus-within:ring-2 focus-within:ring-brand-500 focus-within:ring-offset-2",
            upload.isPending && "pointer-events-none opacity-60",
          )}
        >
          Choose a file
          <input
            id={inputId}
            type="file"
            name={UPLOAD_LIMITS.FILE_FIELD}
            accept={[
              ...UPLOAD_LIMITS.ACCEPTED_MIME_TYPES,
              ...UPLOAD_LIMITS.ACCEPTED_EXTENSIONS,
            ].join(",")}
            aria-describedby={hintId}
            disabled={upload.isPending}
            className="sr-only"
            onChange={(event) => {
              startUpload(event.target.files?.[0]);
              // Clear it so choosing the same file again still fires onChange.
              event.target.value = "";
            }}
          />
        </label>
        <p id={hintId} className="mt-3 text-xs text-slate-500">
          PDF only, up to {formatBytes(UPLOAD_LIMITS.MAX_FILE_BYTES)}.
        </p>
      </div>
      {upload.isPending && (
        <p role="status" className="sr-only">
          Uploading your document.
        </p>
      )}
      {error && <Alert>{error}</Alert>}
    </div>
  );
}
