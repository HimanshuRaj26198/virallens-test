"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/utils/cn";
import { XIcon } from "./icons";

type DrawerSize = "md" | "xl";

const SIZES: Record<DrawerSize, string> = { md: "max-w-lg", xl: "max-w-5xl" };

type DrawerProps = {
  open: boolean;
  size?: DrawerSize;
  // Off for content that manages its own spacing, such as a viewer with a sticky toolbar.
  padded?: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
};

// A panel that slides in from the right. Built on the native <dialog>, like ConfirmDialog:
// showModal() traps focus and makes the page behind it inert, Escape closes it, and focus goes
// back to the button that opened it.
export function Drawer({
  open,
  size = "md",
  padded = true,
  title,
  description,
  onClose,
  children,
}: DrawerProps) {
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
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        // React passes cancel events up through parent dialogs; only handle our own Escape.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      // A click on the dialog element itself (not its content) is a click on the backdrop.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={cn(
        "fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-dvh w-full bg-slate-50 p-0 shadow-2xl animate-slide-in-right backdrop:bg-ink-950/50 backdrop:backdrop-blur-sm",
        SIZES[size],
      )}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-6 py-5">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate text-lg font-semibold text-slate-900">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-1 text-sm text-slate-600">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <XIcon className="size-5" />
          </button>
        </div>
        <div className={cn("flex-1 overflow-y-auto", padded && "px-6 py-6")}>{children}</div>
      </div>
    </dialog>
  );
}
