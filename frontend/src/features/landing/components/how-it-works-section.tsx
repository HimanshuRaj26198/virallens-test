import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { ArrowRightIcon, QuoteIcon, SearchIcon, UploadIcon } from "@/components/ui/icons";
import { ROUTES } from "@/lib/constants";

const STEPS = [
  {
    title: "Upload",
    description:
      "Drop in PDFs: contracts, policies, manuals, reports. Long files and tables welcome.",
    Icon: UploadIcon,
  },
  {
    title: "Ask",
    description: "Ask in plain language, the way you'd ask a colleague who read everything.",
    Icon: SearchIcon,
  },
  {
    title: "Verify",
    description: "Open the cited page and passage behind every answer, and decide with confidence.",
    Icon: QuoteIcon,
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-title"
      className="relative isolate scroll-mt-8 overflow-hidden bg-ink-950 py-24 sm:py-32"
    >
      <div
        aria-hidden="true"
        className="absolute bottom-0 left-1/2 -z-10 size-[36rem] -translate-x-1/2 translate-y-1/2 rounded-full bg-brand-600/20 blur-3xl"
      />

      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <h2
          id="how-title"
          className="text-center text-3xl font-bold tracking-tight text-white sm:text-4xl"
        >
          From a pile of files to a trusted answer
        </h2>

        <ol className="mx-auto mt-16 grid max-w-5xl gap-6 md:grid-cols-3">
          {STEPS.map(({ title, description, Icon }, index) => (
            <li
              key={title}
              className="rounded-3xl border border-white/10 bg-white/[0.03] p-7 backdrop-blur"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-white/10 text-accent-300">
                  <Icon className="size-5" />
                </span>
                <span className="text-sm font-semibold text-slate-500">Step {index + 1}</span>
              </div>
              <h3 className="mt-5 text-xl font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{description}</p>
            </li>
          ))}
        </ol>

        <div className="mt-16 text-center">
          <Link
            href={ROUTES.signup}
            className={buttonStyles({ variant: "glow", size: "lg", className: "group" })}
          >
            Create your free account
            <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
