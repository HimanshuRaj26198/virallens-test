import { CheckIcon, QuoteIcon, SearchIcon } from "@/components/ui/icons";

const SAMPLE_DOCUMENTS = [
  { name: "Vendor_Agreement.pdf", meta: "48 pages · v3", status: "Ready" },
  { name: "Travel_Policy.pdf", meta: "22 pages · v1", status: "Ready" },
  { name: "Q3_Report.pdf", meta: "112 pages", status: "Processing" },
];

const SAMPLE_CITATIONS = [
  { label: "1", source: "Vendor_Agreement.pdf · v3", page: "p. 12" },
  { label: "2", source: "Vendor_Agreement.pdf · v3", page: "p. 31" },
];

function DocumentRow({ name, meta, status }: (typeof SAMPLE_DOCUMENTS)[number]) {
  const isReady = status === "Ready";
  return (
    <li className="flex items-center gap-3 rounded-xl px-2.5 py-2">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/5 text-brand-300">
        <QuoteIcon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-medium text-slate-200">{name}</span>
        <span className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] whitespace-nowrap text-slate-500">
          <span
            className={
              isReady
                ? "inline-flex items-center gap-1 font-medium text-emerald-300"
                : "inline-flex items-center gap-1 font-medium text-amber-300"
            }
          >
            <span
              className={
                isReady
                  ? "size-1.5 rounded-full bg-emerald-400"
                  : "size-1.5 animate-pulse rounded-full bg-amber-400"
              }
            />
            {status}
          </span>
          · {meta}
        </span>
      </span>
    </li>
  );
}

// An illustration of the product, not a live UI, so it is hidden from assistive technology
// and described once in text instead.
export function HeroPreview() {
  return (
    <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
      <p className="sr-only">
        Example: a question about a vendor contract answered with two citations to exact pages.
      </p>
      <div aria-hidden="true" className="relative">
        <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-brand-600/30 via-accent-500/10 to-transparent blur-2xl" />

        <div className="relative grid gap-3 rounded-3xl border border-white/10 bg-ink-900/80 p-3 shadow-2xl shadow-black/50 backdrop-blur-xl sm:grid-cols-5">
          <aside className="hidden rounded-2xl bg-white/[0.03] p-2 sm:col-span-2 sm:block">
            <p className="px-2.5 pb-2 pt-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Your documents
            </p>
            <ul className="space-y-0.5">
              {SAMPLE_DOCUMENTS.map((doc) => (
                <DocumentRow key={doc.name} {...doc} />
              ))}
            </ul>
          </aside>

          <section className="flex flex-col gap-3 rounded-2xl bg-white/[0.03] p-4 sm:col-span-3">
            <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-3.5 py-2.5 text-xs leading-relaxed text-white">
              What notice period do we need to end the vendor contract?
            </div>

            <div className="max-w-[95%] rounded-2xl rounded-bl-md border border-white/10 bg-white/5 px-3.5 py-3 text-xs leading-relaxed text-slate-200">
              Either party can terminate with{" "}
              <strong className="text-white">60 days&apos; written notice</strong>
              <sup className="ml-0.5 font-semibold text-accent-300">1</sup>. Notice must be sent to
              the legal address listed in Schedule B
              <sup className="ml-0.5 font-semibold text-accent-300">2</sup>.
              <div className="mt-3 flex flex-wrap gap-1.5">
                {SAMPLE_CITATIONS.map((citation) => (
                  <span
                    key={citation.label}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-accent-400/20 bg-accent-400/10 px-2 py-1 text-[11px] text-accent-300"
                  >
                    <span className="font-semibold">[{citation.label}]</span>
                    {citation.source} · {citation.page}
                  </span>
                ))}
              </div>
            </div>

            <blockquote className="rounded-xl border-l-2 border-accent-400 bg-ink-800 px-3 py-2 text-[11px] leading-relaxed text-slate-400 italic">
              &ldquo;…either party may terminate this Agreement upon sixty (60) days&apos; prior
              written notice…&rdquo;{" "}
              <span className="not-italic text-slate-500">— p. 12, §14.2</span>
            </blockquote>

            <div className="mt-1 flex items-center gap-2 rounded-xl border border-white/10 bg-ink-800 px-3 py-2.5 text-[11px] text-slate-500">
              <SearchIcon className="size-3.5" />
              Ask anything about your documents…
            </div>
          </section>
        </div>

        <div className="absolute -bottom-5 -left-3 hidden animate-float items-center gap-2 rounded-2xl border border-white/10 bg-ink-800/90 px-3.5 py-2.5 text-xs text-slate-200 shadow-xl backdrop-blur sm:flex">
          <span className="grid size-6 place-items-center rounded-full bg-emerald-400/15 text-emerald-300">
            <CheckIcon className="size-3.5" />
          </span>
          Every claim backed by a source
        </div>
      </div>
    </div>
  );
}
