"use client";

import type { Citation } from "../chat.types";
import { locationLabel, useCitationSource } from "../hooks/use-citation-source";

type CitationChipProps = { marker: number; citation: Citation | undefined };

const CHIP =
  "mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-md px-1 align-text-top text-xs font-semibold tabular-nums";

// An inline [n] marker. While an answer is still streaming its citations aren't known yet, so
// the chip is plain text until the verified answer arrives.
export function CitationChip({ marker, citation }: CitationChipProps) {
  if (!citation) return <span className={`${CHIP} bg-slate-100 text-slate-500`}>{marker}</span>;
  return <LinkedChip citation={citation} />;
}

function LinkedChip({ citation }: { citation: Citation }) {
  const source = useCitationSource(citation);
  const label = `Source ${citation.marker}: ${citation.documentName}, ${locationLabel(citation)}`;
  if (source.state !== "available") {
    return (
      <span title={label} className={`${CHIP} bg-slate-100 text-slate-500`}>
        {citation.marker}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={source.open}
      title={`Open ${citation.documentName} at ${locationLabel(citation)}`}
      aria-label={label}
      className={`${CHIP} bg-brand-100 text-brand-700 transition-colors hover:bg-brand-600 hover:text-white`}
    >
      {citation.marker}
    </button>
  );
}
