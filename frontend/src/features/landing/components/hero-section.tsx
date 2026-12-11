import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { ArrowRightIcon, CheckIcon, SparklesIcon } from "@/components/ui/icons";
import { ROUTES } from "@/lib/constants";
import { HeroPreview } from "./hero-preview";

const TRUST_POINTS = ["Private to your account", "Always the latest version", "Delete means gone"];

export function HeroSection() {
  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate overflow-hidden bg-ink-950 pt-32 pb-24 sm:pt-40 lg:pb-32"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]"
      />
      <div
        aria-hidden="true"
        className="absolute -top-40 left-1/2 -z-10 size-[42rem] -translate-x-1/2 rounded-full bg-brand-600/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute top-1/3 -right-40 -z-10 size-96 rounded-full bg-accent-500/15 blur-3xl"
      />

      <div className="mx-auto grid max-w-7xl items-center gap-16 px-6 lg:grid-cols-2 lg:gap-12 lg:px-8">
        <div className="animate-fade-up text-center lg:text-left">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-brand-200 backdrop-blur">
            <SparklesIcon className="size-3.5 text-accent-300" />
            Answers you can verify, not just believe
          </p>

          <h1
            id="hero-title"
            className="mt-6 text-4xl font-bold tracking-tight text-balance text-white sm:text-5xl lg:text-6xl"
          >
            Ask your documents anything.{" "}
            <span className="bg-gradient-to-r from-brand-300 via-accent-300 to-brand-300 bg-clip-text text-transparent">
              Trust every answer.
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-pretty text-slate-400 sm:text-lg lg:mx-0">
            Upload contracts, policies, manuals and reports. Every answer points to the exact page
            it came from, and when the answer isn&apos;t in your files, we say so instead of
            guessing.
          </p>

          <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
            <Link
              href={ROUTES.signup}
              className={buttonStyles({
                variant: "glow",
                size: "lg",
                className: "group w-full sm:w-auto",
              })}
            >
              Get started free
              <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href={ROUTES.login}
              className={buttonStyles({
                variant: "outline-light",
                size: "lg",
                className: "w-full sm:w-auto",
              })}
            >
              I already have an account
            </Link>
          </div>

          <ul className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-slate-400 lg:justify-start">
            {TRUST_POINTS.map((point) => (
              <li key={point} className="flex items-center gap-1.5">
                <CheckIcon className="size-4 text-emerald-400" />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="animate-fade-up [animation-delay:150ms]">
          <HeroPreview />
        </div>
      </div>
    </section>
  );
}
