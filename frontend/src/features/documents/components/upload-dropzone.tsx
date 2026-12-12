"use client";

import { useId, useState, type DragEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { buttonStyles } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { UploadIcon } from "@/components/ui/icons";
import { UPLOAD_LIMITS } from "@/lib/constants";
import { cn } from "@/utils/cn";
import { formatBytes } from "@/utils/format";
import { useUploadQueue } from "../hooks/use-upload-queue";
import { UploadQueueList } from "./upload-queue-list";

// Drag-and-drop plus a real file input (keyboard and screen-reader friendly), for one file or
// many. Files are checked here for instant feedback; the backend checks them again.
export function UploadDropzone() {
  const inputId = useId();
  const hintId = useId();
  const [isDragging, setIsDragging] = useState(false);
  const queue = useUploadQueue();

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    queue.addFiles(Array.from(event.dataTransfer.files));
  }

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
          {queue.isUploading ? <Spinner className="size-6" /> : <UploadIcon className="size-6" />}
        </span>
        <p className="mt-4 font-semibold text-slate-900">
          {queue.isUploading ? "Uploading… you can add more" : "Drag files here, or"}
        </p>
        <label
          htmlFor={inputId}
          className={cn(
            buttonStyles({ variant: "primary", size: "sm" }),
            "mt-3 cursor-pointer focus-within:ring-2 focus-within:ring-brand-500 focus-within:ring-offset-2",
          )}
        >
          Choose files
          <input
            id={inputId}
            type="file"
            multiple
            name={UPLOAD_LIMITS.FILE_FIELD}
            accept={UPLOAD_LIMITS.ACCEPTED_EXTENSIONS.join(",")}
            aria-describedby={hintId}
            className="sr-only"
            onChange={(event) => {
              queue.addFiles(Array.from(event.target.files ?? []));
              // Clear it so choosing the same files again still fires onChange.
              event.target.value = "";
            }}
          />
        </label>
        <p id={hintId} className="mt-3 text-xs text-slate-500">
          {UPLOAD_LIMITS.ACCEPTED_TYPES_TEXT}, up to {formatBytes(UPLOAD_LIMITS.MAX_FILE_BYTES)}{" "}
          each. Up to {UPLOAD_LIMITS.MAX_FILES_PER_BATCH} files at once.
        </p>
      </div>
      {queue.notice && <Alert variant="info">{queue.notice}</Alert>}
      <UploadQueueList
        items={queue.items}
        isUploading={queue.isUploading}
        onClear={queue.clearFinished}
      />
    </div>
  );
}
