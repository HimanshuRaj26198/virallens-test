"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { DEFAULT_AUTHENTICATED_ROUTE, ROUTES } from "@/lib/constants";
import { authKeys, deleteAccount, login, logout, signup } from "../auth.api";
import type { User } from "../auth.types";

function useCompleteSignIn() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return (user: User, redirectTo: string | null) => {
    // A previous user's cached data must never be shown to the next one.
    queryClient.clear();
    queryClient.setQueryData(authKeys.session, user);
    router.replace(redirectTo ?? DEFAULT_AUTHENTICATED_ROUTE);
  };
}

export function useLogin(redirectTo: string | null) {
  const completeSignIn = useCompleteSignIn();
  return useMutation({
    mutationFn: login,
    onSuccess: (user) => completeSignIn(user, redirectTo),
  });
}

export function useSignup() {
  const completeSignIn = useCompleteSignIn();
  return useMutation({
    mutationFn: signup,
    onSuccess: (user) => completeSignIn(user, null),
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: logout,
    // Clear local state even if the request failed: the user asked to be signed out.
    onSettled: () => {
      queryClient.clear();
      router.replace(ROUTES.login);
    },
  });
}

export function useDeleteAccount() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: deleteAccount,
    // Only on success: a wrong password keeps the user signed in to try again.
    onSuccess: () => {
      queryClient.clear();
      router.replace(ROUTES.signup);
    },
  });
}
