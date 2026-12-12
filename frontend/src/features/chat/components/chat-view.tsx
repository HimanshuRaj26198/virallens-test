"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PlusIcon } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/spinner";
import { isApiError } from "@/lib/api-client";
import { ROUTES } from "@/lib/constants";
import { useChatSession } from "../hooks/use-chat-session";
import { useThreadMessages } from "../hooks/use-threads";
import { ChatComposer } from "./chat-composer";
import { ChatWelcome } from "./chat-welcome";
import { MessageList } from "./message-list";
import { ProcessingNotice } from "./processing-notice";

function useRouteThreadId(): string | null {
  const params = useParams<{ threadId?: string }>();
  return typeof params.threadId === "string" ? params.threadId : null;
}

// One conversation: /chat starts a new one, /chat/<id> continues it.
export function ChatView() {
  const threadId = useRouteThreadId();
  const session = useChatSession();
  const messages = useThreadMessages(threadId);
  const pending = session.pending?.threadId === threadId ? session.pending : null;
  const error = session.error?.threadId === threadId ? session.error : null;
  const items = messages.data ?? [];
  const isEmpty = !threadId || (items.length === 0 && !pending && !error);

  const ask = (question: string) => void session.ask(threadId, question);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* Soft colour behind the conversation; purely decorative. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 size-[36rem] -translate-x-1/2 rounded-full bg-brand-200/40 blur-3xl" />
        <div className="absolute right-0 bottom-0 size-80 rounded-full bg-accent-300/20 blur-3xl" />
      </div>

      <div className="relative flex-1 overflow-y-auto">
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 py-8 sm:px-6">
          {threadId && (
            <div className="mb-6 flex justify-end md:hidden">
              <Link
                href={ROUTES.chat}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-white hover:text-slate-900"
              >
                <PlusIcon className="size-4" />
                New chat
              </Link>
            </div>
          )}
          {threadId && messages.isPending ? (
            <div className="my-auto grid place-items-center text-brand-600">
              <Spinner className="size-8" label="Loading the conversation" />
            </div>
          ) : threadId && messages.isError ? (
            <Alert title="We couldn't load this conversation.">
              <p>{isApiError(messages.error) ? messages.error.message : "Please try again."}</p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={() => messages.refetch()}
              >
                Try again
              </Button>
            </Alert>
          ) : isEmpty ? (
            <div className="my-auto py-6">
              <ChatWelcome onPick={ask} />
              {error && <Alert className="mt-6">{error.message}</Alert>}
            </div>
          ) : (
            <MessageList messages={items} pending={pending} error={error} onAsk={ask} />
          )}
        </div>
      </div>

      <div className="relative bg-gradient-to-t from-slate-50 via-slate-50/90 to-transparent pt-4 pb-4 sm:pb-6">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 sm:px-6">
          <ProcessingNotice />
          <ChatComposer onSend={ask} disabled={session.pending !== null} />
        </div>
      </div>
    </div>
  );
}
