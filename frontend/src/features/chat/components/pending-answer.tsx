import { Spinner } from "@/components/ui/spinner";
import type { AnswerStage } from "../chat.types";
import { AnswerContent } from "./answer-content";
import { AssistantAvatar } from "./assistant-avatar";

const STAGE_LABELS: Record<AnswerStage, string> = {
  starting: "Reading your question…",
  searching: "Searching your documents…",
  writing: "Writing the answer…",
};

type PendingAnswerProps = { stage: AnswerStage; text: string };

// The answer while it streams. Sources appear once it's finished and checked; until then the
// text is a draft that the verified answer replaces.
export function PendingAnswer({ stage, text }: PendingAnswerProps) {
  return (
    <li className="flex gap-3" aria-busy="true">
      <AssistantAvatar />
      <div className="min-w-0 max-w-[85%] flex-1 rounded-3xl rounded-tl-lg border border-slate-200 bg-white px-5 py-4 text-slate-800 shadow-sm">
        {text ? (
          <AnswerContent text={text} citations={[]} />
        ) : (
          <p className="flex items-center gap-2 text-sm text-slate-600">
            <Spinner className="size-4 text-brand-600" />
            {STAGE_LABELS[stage]}
          </p>
        )}
        {text && (
          <p className="mt-3 flex items-center gap-2 text-xs text-slate-500">
            <Spinner className="size-3" />
            Writing… sources are checked when it finishes
          </p>
        )}
      </div>
    </li>
  );
}
