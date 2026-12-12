"use client";

import { VaultIcon } from "@/components/ui/icons";
import { useDocuments, useVault } from "@/features/documents";

// Tells the user what DocLens can answer from, and gets them to the vault in one click.
export function VaultSummary() {
  const { open } = useVault();
  const { data } = useDocuments();
  if (!data) return null;

  const isEmpty = data.total === 0;
  const label = isEmpty
    ? "Your vault is empty. Add a document so there's something to ask about."
    : `${data.total} ${data.total === 1 ? "document" : "documents"} in your vault`;

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-2xl border border-slate-200 bg-white/70 px-4 py-2.5 text-sm text-slate-600 backdrop-blur">
      <VaultIcon className="size-5 text-brand-600" />
      <span>{label}</span>
      <button
        type="button"
        onClick={open}
        className="rounded-lg font-semibold text-brand-700 underline-offset-4 hover:underline"
      >
        {isEmpty ? "Add a document" : "Open vault"}
      </button>
    </div>
  );
}
