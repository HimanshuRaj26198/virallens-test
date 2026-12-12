"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { EyeIcon, FileTextIcon, TrashIcon } from "@/components/ui/icons";
import { cn } from "@/utils/cn";
import { formatBytes, formatDateTime } from "@/utils/format";
import type { DocumentSummary } from "../documents.types";
import { DocumentDetails } from "./document-details";
import { DocumentStatusBadge } from "./document-status-badge";

type DocumentRowProps = {
  document: DocumentSummary;
  onPreview: (document: DocumentSummary) => void;
  onDelete: (document: DocumentSummary) => void;
};

// What a newer version is doing while the active one keeps answering.
function pendingNote(document: DocumentSummary): { text: string; isError: boolean } | null {
  const pending = document.pendingVersion;
  if (!pending || document.activeVersionNumber === null) return null;
  if (pending.status === "failed") {
    return {
      text: `Version ${pending.versionNumber} failed: ${pending.failureReason ?? "unknown error"}. Still answering from version ${document.activeVersionNumber}.`,
      isError: true,
    };
  }
  return {
    text: `Version ${pending.versionNumber} is processing. Answers use version ${document.activeVersionNumber} until it's ready.`,
    isError: false,
  };
}

export function DocumentRow({ document, onPreview, onDelete }: DocumentRowProps) {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const note = pendingNote(document);

  return (
    <li className="px-4 py-4 sm:px-6">
      <div className="flex items-center gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500">
          <FileTextIcon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onPreview(document)}
            title={document.name}
            className="block max-w-full truncate rounded text-left font-medium text-slate-900 hover:text-brand-700 hover:underline"
          >
            {document.name}
          </button>
          <p className="mt-0.5 text-xs text-slate-500">
            {document.activeVersionNumber ? `v${document.activeVersionNumber} · ` : ""}
            {formatBytes(document.sizeBytes)} · {formatDateTime(document.createdAt)}
          </p>
        </div>
        <DocumentStatusBadge status={document.status} />
        <div className="flex shrink-0 items-center">
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Preview ${document.name}`}
            title="Preview"
            onClick={() => onPreview(document)}
          >
            <EyeIcon className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Delete ${document.name}`}
            onClick={() => onDelete(document)}
          >
            <TrashIcon className="size-4" />
          </Button>
        </div>
      </div>
      {document.status === "failed" && document.failureReason && (
        <p className="mt-2 text-xs text-red-700">{document.failureReason}</p>
      )}
      {note && (
        <p className={cn("mt-2 text-xs", note.isError ? "text-red-700" : "text-brand-700")}>
          {note.text}
        </p>
      )}
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={detailsId}
        onClick={() => setExpanded((open) => !open)}
        className="mt-2 rounded text-xs font-semibold text-brand-700 hover:underline"
      >
        {expanded ? "Hide details" : "Summary & versions"}
      </button>
      <div id={detailsId} hidden={!expanded}>
        {expanded && <DocumentDetails document={document} />}
      </div>
    </li>
  );
}
