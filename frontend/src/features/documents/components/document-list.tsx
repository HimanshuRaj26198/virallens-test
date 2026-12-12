"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Spinner } from "@/components/ui/spinner";
import { isApiError } from "@/lib/api-client";
import type { DocumentSummary } from "../documents.types";
import { useDeleteDocument, useDocuments } from "../hooks/use-documents";
import { useVault } from "../hooks/use-vault";
import { DocumentRow } from "./document-row";

const LOAD_FAILED_MESSAGE = "We couldn't load your documents.";
const DELETE_FAILED_MESSAGE = "Delete failed. Please try again.";

export function DocumentList() {
  const documents = useDocuments();
  const removal = useDeleteDocument();
  const [pending, setPending] = useState<DocumentSummary | null>(null);
  const { openPreview } = useVault();

  function closeDialog() {
    setPending(null);
    removal.reset();
  }

  if (documents.isPending) {
    return (
      <div className="grid place-items-center py-16 text-slate-500">
        <Spinner label="Loading your documents" />
      </div>
    );
  }

  if (documents.isError) {
    return (
      <Alert title={LOAD_FAILED_MESSAGE}>
        <p>{isApiError(documents.error) ? documents.error.message : "Please try again."}</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => documents.refetch()}>
          Try again
        </Button>
      </Alert>
    );
  }

  const { items, total } = documents.data;
  if (items.length === 0) {
    return (
      <p className="rounded-2xl bg-white px-6 py-10 text-center text-sm text-slate-600 ring-1 ring-slate-200">
        No documents yet. Upload a file to get started.
      </p>
    );
  }

  return (
    <section aria-labelledby="document-list-title">
      <h2 id="document-list-title" className="mb-3 text-sm font-semibold text-slate-700">
        Your documents ({total})
      </h2>
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
        {items.map((document) => (
          <DocumentRow
            key={document.id}
            document={document}
            onPreview={(item) =>
              openPreview({ documentId: item.id, name: item.name, mimeType: item.mimeType })
            }
            onDelete={setPending}
          />
        ))}
      </ul>

      <ConfirmDialog
        open={pending !== null}
        title="Delete this document?"
        confirmLabel="Delete permanently"
        confirmingLabel="Deleting…"
        isConfirming={removal.isPending}
        error={
          removal.error
            ? isApiError(removal.error)
              ? removal.error.message
              : DELETE_FAILED_MESSAGE
            : null
        }
        onCancel={closeDialog}
        onConfirm={() => {
          if (pending) removal.mutate(pending.id, { onSuccess: closeDialog });
        }}
      >
        <strong className="font-medium text-slate-900">{pending?.name}</strong> and everything
        derived from it will be permanently removed. This can&apos;t be undone.
      </ConfirmDialog>
    </section>
  );
}
