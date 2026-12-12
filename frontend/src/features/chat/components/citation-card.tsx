"use client";

import { FileTextIcon } from "@/components/ui/icons";
import type { Citation } from "../chat.types";
import { locationLabel, useCitationSource } from "../hooks/use-citation-source";

type CitationCardProps = { citation: Citation };

// The one place a source is shown in full: document, version, location and the quoted passage.
export function CitationCard({ citation }: CitationCardProps) {
  const source = useCitationSource(citation);

  if (source.state === "deleted") {
    return (
      <li className="flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-500 ring-1 ring-slate-200">
        <span className="font-semibold tabular-nums">[{citation.marker}]</span>
        Source deleted
      </li>
    );
  }

  return (
    <li className="rounded-2xl bg-white px-4 py-3 text-sm ring-1 ring-slate-200">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold text-brand-700 tabular-nums">[{citation.marker}]</span>
        <FileTextIcon className="size-4 shrink-0 text-slate-400" />
        <span className="min-w-0 truncate font-medium text-slate-900" title={citation.documentName}>
          {citation.documentName}
        </span>
        <span className="text-slate-500">
          v{citation.versionNumber} · {locationLabel(citation)}
        </span>
        {source.state === "available" && (
          <button
            type="button"
            onClick={source.open}
            className="ml-auto rounded-lg px-2 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50"
          >
            {citation.location ? "Show source" : "Open page"}
          </button>
        )}
      </div>
      {citation.snippet && (
        <blockquote className="mt-2 border-l-2 border-brand-200 pl-3 text-slate-600">
          {citation.snippet}
        </blockquote>
      )}
      {source.state === "replaced" && (
        <p className="mt-2 text-xs text-amber-800">
          From version {citation.versionNumber}, which has since been replaced by version{" "}
          {source.activeVersion}. Ask again to get an answer from the current version.
        </p>
      )}
    </li>
  );
}
