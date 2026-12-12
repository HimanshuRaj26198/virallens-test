import { QueryClient } from "@tanstack/react-query";
import { isApiError } from "@/lib/api-client";

const MAX_RETRIES = 2;
const STALE_TIME_MS = 30_000;

// Retrying a 4xx won't change the answer (bad input, not logged in, not found), so only
// network and server errors are retried.
function shouldRetry(failureCount: number, error: unknown): boolean {
  if (isApiError(error) && error.status >= 400 && error.status < 500) return false;
  return failureCount < MAX_RETRIES;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: STALE_TIME_MS, retry: shouldRetry, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
  });
}

// Top-level query keys. Features build their keys under these; a feature that changes another
// feature's data (deleting a document redacts chat answers) invalidates that root.
export const QUERY_ROOTS = {
  documents: "documents",
  threads: "threads",
} as const;
