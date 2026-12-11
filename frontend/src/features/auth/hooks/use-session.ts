"use client";

import { useQuery } from "@tanstack/react-query";
import { authKeys, getCurrentUser } from "../auth.api";

// The signed-in user, from the backend. A 401 surfaces as an ApiError with status 401.
export function useSession() {
  return useQuery({
    queryKey: authKeys.session,
    queryFn: ({ signal }) => getCurrentUser(signal),
  });
}
