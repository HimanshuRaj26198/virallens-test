import { Button } from "@/components/ui/button";
import { FileTextIcon, TrashIcon } from "@/components/ui/icons";
import { formatBytes, formatDateTime } from "@/utils/format";
import type { DocumentSummary } from "../documents.types";
import { DocumentStatusBadge } from "./document-status-badge";

type DocumentRowProps = {
  document: DocumentSummary;
  onDelete: (document: DocumentSummary) => void;
};

export function DocumentRow({ document, onDelete }: DocumentRowProps) {
  return (
    <li className="flex items-center gap-4 px-4 py-4 sm:px-6">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500">
        <FileTextIcon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-slate-900" title={document.name}>
          {document.name}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          {formatBytes(document.sizeBytes)} · {formatDateTime(document.createdAt)}
        </p>
        {document.status === "failed" && document.failureReason && (
          <p className="mt-1 text-xs text-red-700">{document.failureReason}</p>
        )}
      </div>
      <DocumentStatusBadge status={document.status} />
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Delete ${document.name}`}
        onClick={() => onDelete(document)}
      >
        <TrashIcon className="size-4" />
      </Button>
    </li>
  );
}
