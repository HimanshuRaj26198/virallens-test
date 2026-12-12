"use client";

import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { SendIcon, VaultIcon } from "@/components/ui/icons";
import { useVault } from "@/features/documents";
import { CHAT_LIMITS } from "@/lib/constants";
import { cn } from "@/utils/cn";

// disabled: an answer is streaming; one question at a time.
type ChatComposerProps = { onSend: (question: string) => void; disabled?: boolean };

const { QUESTION_MAX_LENGTH, COUNTER_THRESHOLD } = CHAT_LIMITS;

export function ChatComposer({ onSend, disabled = false }: ChatComposerProps) {
  const inputId = useId();
  const hintId = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [question, setQuestion] = useState("");
  const vault = useVault();
  const canSend = question.trim().length > 0 && !disabled;
  const remaining = QUESTION_MAX_LENGTH - question.length;

  // Grows with the text up to the max height set in CSS, then scrolls.
  function resize() {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${input.scrollHeight}px`;
  }

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!canSend) return;
    onSend(question);
    setQuestion("");
    requestAnimationFrame(resize);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, Shift+Enter adds a line; never send mid-composition (e.g. IME input).
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <form onSubmit={submit} className="w-full">
      <div className="flex items-end gap-2 rounded-3xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-900/5 transition-shadow focus-within:border-brand-300 focus-within:shadow-brand-500/10">
        <button
          type="button"
          onClick={vault.open}
          aria-label="Open vault"
          title="Open vault"
          className="grid size-11 shrink-0 place-items-center rounded-2xl text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
        >
          <VaultIcon className="size-5" />
        </button>
        <label htmlFor={inputId} className="sr-only">
          Ask a question about your documents
        </label>
        <textarea
          ref={inputRef}
          id={inputId}
          rows={1}
          value={question}
          maxLength={QUESTION_MAX_LENGTH}
          onChange={(event) => {
            setQuestion(event.target.value);
            resize();
          }}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          aria-describedby={hintId}
          placeholder={disabled ? "Answering…" : "Ask anything about your documents…"}
          className="max-h-48 min-h-11 flex-1 resize-none bg-transparent px-1 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus-visible:outline-none"
        />
        <button
          type="submit"
          disabled={!canSend}
          aria-label="Send question"
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-2xl text-white transition-all",
            canSend
              ? "bg-gradient-to-br from-brand-600 to-accent-500 shadow-lg shadow-brand-500/30 hover:scale-105"
              : "bg-slate-200 text-slate-400",
          )}
        >
          <SendIcon className="size-5" />
        </button>
      </div>
      <p id={hintId} className="mt-2 flex justify-between gap-4 px-3 text-xs text-slate-500">
        <span>
          Answers come only from your vault and show where they came from. If it isn&apos;t in your
          documents, DocLens says so.
        </span>
        {remaining <= COUNTER_THRESHOLD && (
          <span className={cn("shrink-0 tabular-nums", remaining === 0 && "text-red-600")}>
            {remaining} left
          </span>
        )}
      </p>
    </form>
  );
}
