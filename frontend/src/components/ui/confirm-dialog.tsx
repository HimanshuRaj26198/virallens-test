"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Alert } from "./alert";
import { Button } from "./button";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  confirmingLabel?: string;
  isConfirming?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

// The app's one confirmation dialog. Built on the native <dialog> element: showModal() traps
// focus and makes the rest of the page inert, Escape closes it, and focus returns to the
// element that opened it.
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  confirmingLabel,
  isConfirming = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        // React passes cancel events up through parent dialogs; only handle our own Escape.
        if (event.target !== event.currentTarget) return;
        // Escape: let the parent decide, and never close mid-action.
        event.preventDefault();
        if (!isConfirming) onCancel();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-0 shadow-2xl backdrop:bg-ink-950/60 backdrop:backdrop-blur-sm"
    >
      <div className="p-6">
        <h2 id={titleId} className="text-lg font-semibold text-slate-900">
          {title}
        </h2>
        <div id={descriptionId} className="mt-2 text-sm leading-relaxed text-slate-600">
          {children}
        </div>
        {error && <Alert className="mt-4">{error}</Alert>}
      </div>
      <div className="flex justify-end gap-3 rounded-b-2xl border-t border-slate-100 bg-slate-50 px-6 py-4">
        {/* Cancel gets focus first, so Enter never confirms a destructive action by accident. */}
        <Button variant="secondary" onClick={onCancel} disabled={isConfirming} autoFocus>
          Cancel
        </Button>
        <Button
          variant="danger"
          onClick={onConfirm}
          isLoading={isConfirming}
          loadingText={confirmingLabel}
        >
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
