"use client";

import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { isApiError } from "@/lib/api-client";
import { ROUTES } from "@/lib/constants";
import { useSession } from "../hooks/use-session";

function isUnauthorized(error: unknown): boolean {
  return isApiError(error) && error.status === 401;
}

// Renders protected content only once the backend confirms the session. The proxy's cookie
// check is just a fast redirect; this is where an expired or revoked session is caught.
export function SessionGate({ children }: { children: ReactNode }) {
  const session = useSession();
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const signedOut = isUnauthorized(session.error);

  useEffect(() => {
    if (!signedOut) return;
    queryClient.clear();
    router.replace(`${ROUTES.login}?next=${encodeURIComponent(pathname)}`);
  }, [signedOut, queryClient, router, pathname]);

  if (session.isPending || signedOut) {
    return (
      <div className="grid flex-1 place-items-center py-24 text-brand-600">
        <Spinner className="size-8" label="Checking your session" />
      </div>
    );
  }

  if (session.isError) {
    return (
      <div className="mx-auto w-full max-w-md py-24">
        <Alert title="We couldn't load your account">
          <p>{isApiError(session.error) ? session.error.message : "Please try again."}</p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={() => void session.refetch()}
          >
            Try again
          </Button>
        </Alert>
      </div>
    );
  }

  return children;
}
