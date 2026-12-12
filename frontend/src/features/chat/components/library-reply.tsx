"use client";

import { VaultIcon } from "@/components/ui/icons";
import { useVault } from "@/features/documents";
import { AnswerContent } from "./answer-content";

type LibraryReplyProps = { content: string };

// "What documents do I have?": the server lists the vault from its own records, so the source
// shown is the vault, not a page.
export function LibraryReply({ content }: LibraryReplyProps) {
  const { open } = useVault();
  return (
    <div className="rounded-3xl rounded-tl-lg border border-slate-200 bg-white px-5 py-4 text-slate-800 shadow-sm">
      <AnswerContent text={content} citations={[]} />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <VaultIcon className="size-4" />
          From your vault&apos;s document list
        </span>
        <button
          type="button"
          onClick={open}
          className="rounded-lg px-2 py-1 font-semibold text-brand-700 hover:bg-brand-50"
        >
          Open vault
        </button>
      </div>
    </div>
  );
}
