"use client";

import { VaultIcon } from "@/components/ui/icons";
import { cn } from "@/utils/cn";
import { useDocuments } from "../hooks/use-documents";
import { useVault } from "../hooks/use-vault";

type VaultButtonProps = { className?: string };

export function VaultButton({ className }: VaultButtonProps) {
  const { open } = useVault();
  const total = useDocuments().data?.total;

  return (
    <button
      type="button"
      onClick={open}
      aria-label={total === undefined ? "Open vault" : `Open vault, ${total} documents`}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:border-brand-300 hover:text-brand-700",
        className,
      )}
    >
      <VaultIcon className="size-5 text-brand-600" />
      <span className="hidden sm:inline">Vault</span>
      {total !== undefined && (
        <span className="grid min-w-5 place-items-center rounded-full bg-brand-600 px-1.5 text-xs leading-5 text-white">
          {total}
        </span>
      )}
    </button>
  );
}
