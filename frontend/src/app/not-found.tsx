import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { buttonStyles } from "@/components/ui/button";
import { ROUTES } from "@/lib/constants";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-white px-6">
      <div className="text-center">
        <Logo className="justify-center" />
        <p className="mt-10 text-sm font-semibold text-brand-600">404</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Page not found</h1>
        <p className="mt-3 text-slate-600">
          This page doesn&apos;t exist, or you don&apos;t have access to it.
        </p>
        <Link href={ROUTES.home} className={buttonStyles({ className: "mt-8" })}>
          Back to home
        </Link>
      </div>
    </main>
  );
}
