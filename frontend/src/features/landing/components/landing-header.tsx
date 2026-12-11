import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { buttonStyles } from "@/components/ui/button";
import { ROUTES } from "@/lib/constants";

export function LandingHeader() {
  return (
    <header className="absolute inset-x-0 top-0 z-20">
      <nav
        aria-label="Main"
        className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-8"
      >
        <Logo tone="light" />
        <div className="hidden items-center gap-8 text-sm font-medium text-slate-300 md:flex">
          <a href="#features" className="transition-colors hover:text-white">
            Features
          </a>
          <a href="#how-it-works" className="transition-colors hover:text-white">
            How it works
          </a>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href={ROUTES.login}
            className={buttonStyles({ variant: "outline-light", size: "sm" })}
          >
            Log in
          </Link>
          <Link href={ROUTES.signup} className={buttonStyles({ variant: "glow", size: "sm" })}>
            Sign up
          </Link>
        </div>
      </nav>
    </header>
  );
}
