import { apiRequest } from "@/lib/api-client";
import type { LoginFormValues, SignupFormValues } from "./auth.schema";
import type { User } from "./auth.types";

type UserResponse = { user: User };

// Query keys for this feature live here, next to the calls they cache.
export const authKeys = {
  session: ["auth", "session"] as const,
};

export async function signup(values: SignupFormValues): Promise<User> {
  return (await apiRequest<UserResponse>("/auth/signup", { method: "POST", body: values })).user;
}

export async function login(values: LoginFormValues): Promise<User> {
  return (await apiRequest<UserResponse>("/auth/login", { method: "POST", body: values })).user;
}

export function logout(): Promise<void> {
  return apiRequest<void>("/auth/logout", { method: "POST" });
}

// Permanently deletes the account and everything in it. The password is asked again so a
// session left open on a shared computer can't do this alone.
export function deleteAccount(password: string): Promise<void> {
  return apiRequest<void>("/account", { method: "DELETE", body: { password } });
}

export async function getCurrentUser(signal?: AbortSignal): Promise<User> {
  return (await apiRequest<UserResponse>("/auth/me", { signal })).user;
}
