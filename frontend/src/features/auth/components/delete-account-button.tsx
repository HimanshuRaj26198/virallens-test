"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TrashIcon } from "@/components/ui/icons";
import { useDeleteAccount } from "../hooks/use-auth-actions";
import { PasswordInput } from "./password-input";

export function DeleteAccountButton() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const deletion = useDeleteAccount();

  const close = () => {
    setOpen(false);
    setPassword("");
    deletion.reset();
  };

  const confirm = () => {
    if (password) deletion.mutate(password);
  };

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)} aria-label="Delete account">
        <TrashIcon className="size-4" />
      </Button>
      <ConfirmDialog
        open={open}
        title="Delete your account?"
        confirmLabel="Delete account"
        confirmingLabel="Deleting…"
        isConfirming={deletion.isPending}
        error={deletion.error?.message ?? null}
        onConfirm={confirm}
        onCancel={close}
      >
        <p>
          This permanently deletes your account, every document and version, everything made from
          them (summaries and search data) and all your conversations. It can&apos;t be undone.
        </p>
        <form
          className="mt-4"
          onSubmit={(event) => {
            event.preventDefault();
            confirm();
          }}
        >
          <PasswordInput
            label="Enter your password to confirm"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={deletion.isPending}
          />
        </form>
      </ConfirmDialog>
    </>
  );
}
