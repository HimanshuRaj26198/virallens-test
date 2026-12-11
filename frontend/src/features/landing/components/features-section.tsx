import type { ComponentType, SVGProps } from "react";
import {
  LayersIcon,
  QuoteIcon,
  ShieldIcon,
  SparklesIcon,
  TableIcon,
  TrashIcon,
} from "@/components/ui/icons";

type Feature = {
  title: string;
  description: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
};

// One card per promise we make to users; each maps to a concern early users raised.
const FEATURES: Feature[] = [
  {
    title: "Cited, or not answered",
    description:
      "Every answer links to the page and passage it came from. If your documents don't contain the answer, you're told plainly.",
    Icon: QuoteIcon,
  },
  {
    title: "Private by design",
    description:
      "Your files, and everything derived from them, are only ever visible to your account. Never to other users.",
    Icon: ShieldIcon,
  },
  {
    title: "Always the latest version",
    description:
      "Upload a new version and answers switch to it. Old versions never sneak back into an answer.",
    Icon: LayersIcon,
  },
  {
    title: "Built for long PDFs and tables",
    description:
      "Long reports and table-heavy files keep their structure and page numbers, so answers stay precise.",
    Icon: TableIcon,
  },
  {
    title: "Know what's inside",
    description:
      "Get a short summary and suggested questions for each upload, even for files written by someone else.",
    Icon: SparklesIcon,
  },
  {
    title: "Delete means gone",
    description:
      "Remove a document and its file, text and search index are permanently deleted. Nothing lingers.",
    Icon: TrashIcon,
  },
];

export function FeaturesSection() {
  return (
    <section
      id="features"
      aria-labelledby="features-title"
      className="scroll-mt-8 bg-white py-24 sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold tracking-wide text-brand-600 uppercase">
            Built for real decisions
          </p>
          <h2
            id="features-title"
            className="mt-3 text-3xl font-bold tracking-tight text-balance text-slate-900 sm:text-4xl"
          >
            A wrong answer is worse than no answer
          </h2>
          <p className="mt-4 text-lg text-pretty text-slate-600">
            So everything here is designed around one idea: you should be able to check every word.
          </p>
        </div>

        <ul className="mx-auto mt-16 grid max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ title, description, Icon }) => (
            <li
              key={title}
              className="group rounded-3xl border border-slate-200 bg-slate-50/50 p-7 transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:bg-white hover:shadow-xl hover:shadow-brand-500/5"
            >
              <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-500 text-white shadow-lg shadow-brand-500/25">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-5 text-lg font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
