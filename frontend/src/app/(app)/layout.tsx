import { Suspense } from "react";
import { Logo } from "@/components/layout/logo";
import { Spinner } from "@/components/ui/spinner";
import { SessionGate, UserMenu } from "@/features/auth";
import { VaultButton, VaultProvider } from "@/features/documents";
import { ROUTES } from "@/lib/constants";

// Protected pages deliberately wait for the backend to confirm the session (SessionGate) before
// rendering anything private, so they can't be part of an instant static shell.
export const instant = false;

// A full-height app: the header stays put and each page manages its own scrolling (the chat
// scrolls its messages while the question box stays at the bottom).
// SessionGate and the chat read the URL (pathname, thread id), which isn't known when a route
// with a dynamic segment like /chat/[threadId] is prerendered; the Suspense boundary gives the
// build a fallback to use instead.
export default function AppGroupLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-slate-50">
      <Suspense
        fallback={
          <div className="grid flex-1 place-items-center py-24 text-brand-600">
            <Spinner className="size-8" label="Checking your session" />
          </div>
        }
      >
        <SessionGate>
          <VaultProvider>
            <header className="z-10 shrink-0 border-b border-slate-200 bg-white/80 backdrop-blur">
              <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
                <Logo href={ROUTES.chat} />
                <div className="flex items-center gap-2 sm:gap-4">
                  <VaultButton />
                  <UserMenu />
                </div>
              </div>
            </header>
            <main className="flex min-h-0 flex-1 flex-col">{children}</main>
          </VaultProvider>
        </SessionGate>
      </Suspense>
    </div>
  );
}
