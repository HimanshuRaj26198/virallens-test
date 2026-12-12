"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { MessageSquareIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/spinner";
import { isApiError } from "@/lib/api-client";
import { ROUTES, threadPath } from "@/lib/constants";
import { cn } from "@/utils/cn";
import { formatDateTime } from "@/utils/format";
import type { ThreadSummary } from "../chat.types";
import { useDeleteThread, useThreads } from "../hooks/use-threads";

type ThreadListProps = { onNavigate?: () => void };

// The user's conversations, newest activity first.
export function ThreadList({ onNavigate }: ThreadListProps) {
  const threads = useThreads();
  const removal = useDeleteThread();
  const router = useRouter();
  const params = useParams<{ threadId?: string }>();
  const [pending, setPending] = useState<ThreadSummary | null>(null);

  function closeDialog() {
    setPending(null);
    removal.reset();
  }

  function confirmDelete() {
    if (!pending) return;
    const wasOpen = params.threadId === pending.id;
    removal.mutate(pending.id, {
      onSuccess: () => {
        closeDialog();
        if (wasOpen) router.replace(ROUTES.chat);
      },
    });
  }

  return (
    <nav aria-label="Conversations" className="flex min-h-0 flex-1 flex-col gap-3">
      <Link
        href={ROUTES.chat}
        onClick={onNavigate}
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-accent-500 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-brand-500/20 transition hover:brightness-110"
      >
        <PlusIcon className="size-4" />
        New chat
      </Link>

      {threads.isPending && (
        <div className="grid place-items-center py-8 text-slate-400">
          <Spinner label="Loading conversations" />
        </div>
      )}
      {threads.isError && (
        <p className="px-2 text-sm text-slate-500">
          Conversations couldn&apos;t be loaded.{" "}
          <button
            type="button"
            className="font-semibold text-brand-700"
            onClick={() => threads.refetch()}
          >
            Retry
          </button>
        </p>
      )}
      {threads.data?.items.length === 0 && (
        <p className="px-2 text-sm text-slate-500">Your conversations will appear here.</p>
      )}

      <ul className="-mx-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1">
        {threads.data?.items.map((thread) => {
          const active = params.threadId === thread.id;
          return (
            <li key={thread.id} className="group relative">
              <Link
                href={threadPath(thread.id)}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-start gap-2 rounded-xl py-2 pr-10 pl-3 text-sm transition-colors",
                  active
                    ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200"
                    : "text-slate-600 hover:bg-white/70",
                )}
              >
                <MessageSquareIcon className="mt-0.5 size-4 shrink-0 text-slate-400" />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{thread.title}</span>
                  <span className="block text-xs text-slate-400">
                    {formatDateTime(thread.lastMessageAt)}
                  </span>
                </span>
              </Link>
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Delete conversation ${thread.title}`}
                onClick={() => setPending(thread)}
                className="absolute top-1.5 right-1 opacity-100 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100"
              >
                <TrashIcon className="size-4" />
              </Button>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={pending !== null}
        title="Delete this conversation?"
        confirmLabel="Delete permanently"
        confirmingLabel="Deleting…"
        isConfirming={removal.isPending}
        error={
          removal.error
            ? isApiError(removal.error)
              ? removal.error.message
              : "Delete failed."
            : null
        }
        onCancel={closeDialog}
        onConfirm={confirmDelete}
      >
        <strong className="font-medium text-slate-900">{pending?.title}</strong> and all its
        messages will be permanently removed. Your documents are not affected.
      </ConfirmDialog>
    </nav>
  );
}
