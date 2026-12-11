import { Logo } from "@/components/layout/logo";
import { APP_NAME } from "@/lib/constants";

export function LandingFooter() {
  return (
    <footer className="border-t border-white/10 bg-ink-950">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-8 sm:flex-row lg:px-8">
        <Logo tone="light" />
        <p className="text-sm text-slate-500">
          {APP_NAME}: chat with your documents, with a source for every answer.
        </p>
      </div>
    </footer>
  );
}
