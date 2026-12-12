"use client";

import { useId, useState } from "react";
import { buttonStyles } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { UploadIcon } from "@/components/ui/icons";
import { isApiError } from "@/lib/api-client";
import { UPLOAD_LIMITS } from "@/lib/constants";
import { cn } from "@/utils/cn";
import { validateUploadFile } from "../documents.validation";
import type { DocumentSummary } from "../documents.types";
import { useUploadNewVersion } from "../hooks/use-documents";

type NewVersionButtonProps = { document: DocumentSummary; disabled: boolean };

const UPLOAD_FAILED_MESSAGE = "Upload failed. Please try again.";

// Replaces a document's file. The current version keeps answering until the new one is ready,
// then it is removed, so answers never come from an old version.
export function NewVersionButton({ document, disabled }: NewVersionButtonProps) {
  const inputId = useId();
  const upload = useUploadNewVersion();
  const [clientError, setClientError] = useState<string | null>(null);
  const isBusy = disabled || upload.isPending;

  function startUpload(file: File | undefined) {
    if (!file || isBusy) return;
    upload.reset();
    const problem = validateUploadFile(file);
    setClientError(problem);
    if (!problem) upload.mutate({ documentId: document.id, file });
  }

  const error =
    clientError ??
    (upload.error
      ? isApiError(upload.error)
        ? upload.error.message
        : UPLOAD_FAILED_MESSAGE
      : null);

  return (
    <div>
      <label
        htmlFor={inputId}
        title={disabled ? "Wait until the current version has finished processing" : undefined}
        className={cn(
          buttonStyles({ variant: "secondary", size: "sm" }),
          "cursor-pointer focus-within:ring-2 focus-within:ring-brand-500 focus-within:ring-offset-2",
          isBusy && "pointer-events-none opacity-60",
        )}
      >
        {upload.isPending ? <Spinner className="size-4" /> : <UploadIcon className="size-4" />}
        {upload.isPending ? "Uploading…" : "Upload new version"}
        <input
          id={inputId}
          type="file"
          accept={UPLOAD_LIMITS.ACCEPTED_EXTENSIONS.join(",")}
          aria-label={`Upload a new version of ${document.name}`}
          disabled={isBusy}
          className="sr-only"
          onChange={(event) => {
            startUpload(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </label>
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
