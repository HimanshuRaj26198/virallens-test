import { AlertTriangleIcon, RefreshIcon, SearchIcon } from "@/components/ui/icons";
import type { ChatMessage } from "../chat.types";
import { AnswerContent } from "./answer-content";
import { AssistantAvatar } from "./assistant-avatar";
import { CitationCard } from "./citation-card";
import { LibraryReply } from "./library-reply";

type MessageBubbleProps = {
  message: ChatMessage;
  // Asks the question again; offered on failed answers.
  onRetry?: () => void;
};

export function UserBubble({ text }: { text: string }) {
  return (
    <li className="flex justify-end">
      <p className="max-w-[85%] rounded-3xl rounded-br-lg bg-gradient-to-br from-brand-600 to-brand-500 px-5 py-3 whitespace-pre-wrap text-white shadow-md shadow-brand-500/20">
        <span className="sr-only">You: </span>
        {text}
      </p>
    </li>
  );
}

function AnswerBody({ message, onRetry }: MessageBubbleProps) {
  if (message.redacted) {
    return (
      <div className="rounded-3xl rounded-tl-lg bg-slate-100 px-5 py-4 text-sm text-slate-600 italic">
        {message.content}
      </div>
    );
  }
  if (message.outcome === "library") return <LibraryReply content={message.content} />;
  if (message.outcome === "conversation") {
    return (
      <p className="rounded-3xl rounded-tl-lg border border-slate-200 bg-white px-5 py-4 leading-relaxed whitespace-pre-wrap text-slate-800 shadow-sm">
        {message.content}
      </p>
    );
  }
  if (message.outcome === "not_found") {
    return (
      <div className="rounded-3xl rounded-tl-lg border border-slate-200 bg-white px-5 py-4">
        <p className="flex items-center gap-2 font-semibold text-slate-900">
          <SearchIcon className="size-4 text-slate-500" />
          Not found in your documents
        </p>
        <p className="mt-1 text-sm text-slate-600">
          {message.content} Rather than guess, DocLens only answers from what your documents say.
          Try different wording, or check the right document is in your vault and ready.
        </p>
      </div>
    );
  }
  if (message.outcome === "failed") {
    return (
      <div className="rounded-3xl rounded-tl-lg border border-amber-200 bg-amber-50 px-5 py-4 text-amber-950">
        <p className="flex items-center gap-2 font-semibold">
          <AlertTriangleIcon className="size-4" />
          No answer I can back up
        </p>
        <p className="mt-1 text-sm text-amber-900">{message.content}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-amber-900 hover:underline"
          >
            <RefreshIcon className="size-4" />
            Try again
          </button>
        )}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-3xl rounded-tl-lg border border-slate-200 bg-white px-5 py-4 text-slate-800 shadow-sm">
        <AnswerContent text={message.content} citations={message.citations} />
      </div>
      <section aria-label="Sources">
        <h3 className="sr-only">Sources</h3>
        <ul className="flex flex-col gap-2">
          {message.citations.map((citation) => (
            <CitationCard key={citation.marker} citation={citation} />
          ))}
        </ul>
      </section>
    </div>
  );
}

export function MessageBubble({ message, onRetry }: MessageBubbleProps) {
  if (message.role === "user") return <UserBubble text={message.content} />;
  return (
    <li className="flex gap-3">
      <AssistantAvatar />
      <div className="min-w-0 max-w-[85%] flex-1">
        <span className="sr-only">DocLens: </span>
        <AnswerBody message={message} onRetry={onRetry} />
      </div>
    </li>
  );
}
