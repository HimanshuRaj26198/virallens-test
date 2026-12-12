"use client";

import { Button } from "@/components/ui/button";
import { LogOutIcon } from "@/components/ui/icons";
import { useLogout } from "../hooks/use-auth-actions";
import { useSession } from "../hooks/use-session";
import { DeleteAccountButton } from "./delete-account-button";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function UserMenu() {
  const { data: user } = useSession();
  const logoutMutation = useLogout();
  if (!user) return null;

  return (
    <div className="flex items-center gap-3">
      <div className="text-right">
        <p className="hidden text-sm font-semibold text-slate-900 sm:block">{user.name}</p>
        <p className="hidden text-xs text-slate-500 sm:block">{user.email}</p>
        {/* Always visible, even on narrow screens where name and email are hidden. */}
        <p className="text-xs font-medium tabular-nums tracking-wide text-slate-500">
          <span className="sr-only">User code: </span>
          {user.userCode}
        </p>
      </div>
      <span
        aria-hidden="true"
        className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-accent-500 text-sm font-semibold text-white"
      >
        {getInitials(user.name)}
      </span>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => logoutMutation.mutate()}
        isLoading={logoutMutation.isPending}
        aria-label="Log out"
      >
        <LogOutIcon className="size-4" />
        <span className="hidden sm:inline">Log out</span>
      </Button>
      <DeleteAccountButton />
    </div>
  );
}
