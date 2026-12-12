"use client";

import { useEffect, useRef } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { AnswerError, ChatMessage, PendingAnswer as Pending } from "../chat.types";
import { MessageBubble, UserBubble } from "./message-bubble";
import { PendingAnswer } from "./pending-answer";

type MessageListProps = {
  messages: ChatMessage[];
  pending: Pending | null;
  error: AnswerError | null;
  onAsk: (question: string) => void;
};

// The question a failed answer was for: the user message just before it.
function questionBefore(messages: ChatMessage[], index: number): string | undefined {
  const previous = messages[index - 1];
  return previous?.role === "user" ? previous.content : undefined;
}

export function MessageList({ messages, pending, error, onAsk }: MessageListProps) {
  const endRef = useRef<HTMLDivElement>(null);
  const isBusy = pending !== null;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, pending?.stage, pending?.text.length, error]);

  return (
    <div role="log" aria-live="polite" aria-label="Conversation">
      <ol className="flex flex-col gap-6">
        {messages.map((message, index) => {
          const question = questionBefore(messages, index);
          const canRetry = message.outcome === "failed" && question && !isBusy;
          return (
            <MessageBubble
              key={message.id}
              message={message}
              onRetry={canRetry ? () => onAsk(question) : undefined}
            />
          );
        })}
        {pending && (
          <>
            <UserBubble text={pending.question} />
            <PendingAnswer stage={pending.stage} text={pending.text} />
          </>
        )}
      </ol>
      {error && (
        <Alert className="mt-6" title="The answer didn't come through.">
          <p>{error.message}</p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            disabled={isBusy}
            onClick={() => onAsk(error.question)}
          >
            Try again
          </Button>
        </Alert>
      )}
      <div ref={endRef} />
    </div>
  );
}
