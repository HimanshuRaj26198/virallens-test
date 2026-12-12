"use client";

import type { ComponentType, SVGProps } from "react";
import { LayersIcon, QuoteIcon, SearchIcon, TableIcon } from "@/components/ui/icons";
import { useSession } from "@/features/auth";
import { useDocuments, type DocumentSummary } from "@/features/documents";
import { AssistantAvatar } from "./assistant-avatar";
import { VaultSummary } from "./vault-summary";

type Suggestion = { icon: ComponentType<SVGProps<SVGSVGElement>>; question: string };

// Starting points for when the user's own documents haven't suggested any yet.
const GENERIC_SUGGESTIONS: Suggestion[] = [
  { icon: LayersIcon, question: "Summarize the key points of my most recent document" },
  { icon: SearchIcon, question: "What dates and deadlines are mentioned in my documents?" },
  { icon: TableIcon, question: "List the totals from the tables, and where each one comes from" },
  { icon: QuoteIcon, question: "What do these documents require me to do?" },
];

const ICONS = GENERIC_SUGGESTIONS.map((suggestion) => suggestion.icon);

// Questions written from the user's own ready documents, one from each document in turn.
function documentSuggestions(documents: DocumentSummary[]): Suggestion[] {
  const lists = documents
    .filter((document) => document.status === "ready")
    .map((document) => document.suggestedQuestions);
  const picked: string[] = [];
  for (let round = 0; picked.length < GENERIC_SUGGESTIONS.length; round += 1) {
    const row = lists.map((questions) => questions[round]).filter((q): q is string => !!q);
    if (!row.length) break;
    picked.push(...row);
  }
  return picked
    .slice(0, GENERIC_SUGGESTIONS.length)
    .map((question, index) => ({ icon: ICONS[index % ICONS.length] ?? SearchIcon, question }));
}

type ChatWelcomeProps = { onPick: (question: string) => void };

export function ChatWelcome({ onPick }: ChatWelcomeProps) {
  const firstName = useSession().data?.name.split(" ")[0];
  const fromDocuments = documentSuggestions(useDocuments().data?.items ?? []);
  const suggestions = fromDocuments.length ? fromDocuments : GENERIC_SUGGESTIONS;

  return (
    <div className="flex flex-col items-center text-center animate-fade-up">
      <AssistantAvatar size="lg" className="animate-float" />
      <h1 className="mt-6 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
        {firstName ? `Hi ${firstName}, ` : ""}
        <span className="bg-gradient-to-r from-brand-600 to-accent-500 bg-clip-text text-transparent">
          what would you like to know?
        </span>
      </h1>
      <p className="mt-3 max-w-lg text-slate-600">
        Ask in plain language. Every answer shows the document and the page, sheet, slide or section
        it came from.
      </p>

      <div className="mt-6">
        <VaultSummary />
      </div>

      <ul className="mt-8 grid w-full gap-3 sm:grid-cols-2" aria-label="Suggested questions">
        {suggestions.map(({ icon: Icon, question }) => (
          <li key={question}>
            <button
              type="button"
              onClick={() => onPick(question)}
              className="group flex h-full w-full items-start gap-3 rounded-2xl border border-slate-200 bg-white/80 p-4 text-left text-sm text-slate-700 shadow-sm backdrop-blur transition-all hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white">
                <Icon className="size-4" />
              </span>
              <span className="pt-1.5">{question}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
