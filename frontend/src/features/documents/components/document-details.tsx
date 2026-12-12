"use client";

import type { DocumentSummary } from "../documents.types";
import { isDocumentInProgress } from "../hooks/use-documents";
import { NewVersionButton } from "./new-version-button";

type DocumentDetailsProps = { document: DocumentSummary };

// The expandable part of a vault row: what the document is about (for files written by
// someone else) and the version controls.
export function DocumentDetails({ document }: DocumentDetailsProps) {
  const { summary, suggestedQuestions, activeVersionNumber, versionCount, pageCount } = document;

  return (
    <div className="mt-3 flex flex-col gap-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
      {summary ? (
        <div>
          <h3 className="font-semibold text-slate-900">About this document</h3>
          <p className="mt-1 leading-relaxed">{summary}</p>
        </div>
      ) : (
        <p className="text-slate-500">
          {document.status === "ready"
            ? "No summary is available for this document."
            : "A summary will appear here once the document is ready."}
        </p>
      )}
      {suggestedQuestions.length > 0 && (
        <div>
          <h3 className="font-semibold text-slate-900">Questions it can answer</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {suggestedQuestions.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
        <p className="text-xs text-slate-500">
          {activeVersionNumber
            ? `Answering from version ${activeVersionNumber} of ${versionCount}`
            : "No version is ready yet"}
          {pageCount ? ` · ${pageCount} ${pageCount === 1 ? "page" : "pages"}` : ""}
        </p>
        <NewVersionButton document={document} disabled={isDocumentInProgress(document)} />
      </div>
    </div>
  );
}
