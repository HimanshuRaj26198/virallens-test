import { Logo } from "@/components/layout/logo";
import { SessionGate, UserMenu } from "@/features/auth";
import { ROUTES } from "@/lib/constants";

// Protected pages deliberately wait for the backend to confirm the session (SessionGate) before
// rendering anything private, so they can't be part of an instant static shell.
export const instant = false;

export default function AppGroupLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3 lg:px-8">
          <Logo href={ROUTES.documents} />
          <UserMenu />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-6 py-10 lg:px-8">
        <SessionGate>{children}</SessionGate>
      </main>
    </div>
  );
}
