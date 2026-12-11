import type { ReactNode } from "react";
import { Logo } from "@/components/layout/logo";
import { CheckIcon } from "@/components/ui/icons";

const PROMISES = [
  "Every answer cites the exact page it came from",
  "Your documents are visible only to you",
  "Answers always use the newest version you uploaded",
  "Deleting a file removes everything derived from it",
];

type AuthLayoutProps = { children: ReactNode };

// Split screen: brand panel on the left (large screens only), form on the right.
export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative isolate hidden overflow-hidden bg-ink-950 p-12 lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-grid [mask-image:radial-gradient(ellipse_at_top_left,black_20%,transparent_70%)]"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-32 -left-32 -z-10 size-[28rem] rounded-full bg-brand-600/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute top-1/4 -right-24 -z-10 size-72 rounded-full bg-accent-500/15 blur-3xl"
        />

        <Logo tone="light" />

        <div className="max-w-md">
          <h2 className="text-3xl font-bold tracking-tight text-balance text-white">
            Answers from your documents, with the receipts.
          </h2>
          <ul className="mt-8 space-y-4">
            {PROMISES.map((promise) => (
              <li key={promise} className="flex items-start gap-3 text-slate-300">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-emerald-300">
                  <CheckIcon className="size-3.5" />
                </span>
                {promise}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-sm text-slate-500">A wrong answer is worse than no answer.</p>
      </aside>

      <main className="flex flex-col bg-white px-6 py-8 sm:px-12">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          {children}
        </div>
      </main>
    </div>
  );
}
