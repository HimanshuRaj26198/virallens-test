import Link from "next/link";
import { APP_NAME, ROUTES } from "@/lib/constants";
import { cn } from "@/utils/cn";

type LogoProps = { tone?: "light" | "dark"; href?: string; className?: string };

// tone="light" for dark backgrounds, tone="dark" for light ones.
export function Logo({ tone = "dark", href = ROUTES.home, className }: LogoProps) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5 rounded-lg", className)}
      aria-label={`${APP_NAME} home`}
    >
      <span className="relative grid size-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-500 shadow-lg shadow-brand-500/30">
        <svg viewBox="0 0 24 24" className="size-5 text-white" fill="none" aria-hidden="true">
          <path
            d="M7 4h7l4 4v12H7z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="12.5" cy="13.5" r="2.6" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M14.4 15.4L16.5 17.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span
        className={cn(
          "text-lg font-bold tracking-tight",
          tone === "light" ? "text-white" : "text-slate-900",
        )}
      >
        {APP_NAME}
      </span>
    </Link>
  );
}
