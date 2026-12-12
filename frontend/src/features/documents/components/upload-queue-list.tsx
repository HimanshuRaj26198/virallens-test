"use client";

import { Button } from "@/components/ui/button";
import { AlertTriangleIcon, CheckIcon } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/spinner";
import type { QueuedUpload } from "../hooks/use-upload-queue";

type UploadQueueListProps = {
  items: QueuedUpload[];
  isUploading: boolean;
  onClear: () => void;
};

const STATUS_TEXT: Record<QueuedUpload["status"], string> = {
  waiting: "Waiting",
  uploading: "Uploading…",
  done: "Uploaded",
  failed: "Not uploaded",
};

function StatusIcon({ status }: { status: QueuedUpload["status"] }) {
  if (status === "uploading") return <Spinner className="size-4 text-brand-600" />;
  if (status === "done") return <CheckIcon className="size-4 text-emerald-600" />;
  if (status === "failed") return <AlertTriangleIcon className="size-4 text-red-600" />;
  return <span className="size-4 rounded-full border-2 border-slate-300" />;
}

// One line per chosen file. Status is spelled out, not shown by color alone.
export function UploadQueueList({ items, isUploading, onClear }: UploadQueueListProps) {
  if (!items.length) return null;
  const done = items.filter((item) => item.status === "done").length;
  const failed = items.filter((item) => item.status === "failed").length;
  const summary = isUploading
    ? `Uploading ${done + failed + 1} of ${items.length}`
    : `${done} of ${items.length} uploaded${failed ? `, ${failed} not uploaded` : ""}`;

  return (
    <section aria-label="Uploads" className="rounded-2xl bg-white ring-1 ring-slate-200">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-2.5">
        <p role="status" className="text-sm font-semibold text-slate-900">
          {summary}
        </p>
        {!isUploading && (
          <Button variant="ghost" size="sm" onClick={onClear}>
            Clear
          </Button>
        )}
      </div>
      <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
        {items.map((item) => (
          <li key={item.id} className="flex items-start gap-3 px-4 py-2.5 text-sm">
            <span className="mt-0.5 shrink-0">
              <StatusIcon status={item.status} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-slate-800" title={item.name}>
                {item.name}
              </p>
              {item.error && <p className="mt-0.5 text-xs text-red-700">{item.error}</p>}
            </div>
            <span className="shrink-0 text-xs text-slate-500">{STATUS_TEXT[item.status]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
