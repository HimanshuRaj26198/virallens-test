"use client";

import { createContext, useContext } from "react";
import type { PreviewTarget } from "../documents.types";

export type VaultControls = {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  // Opens the in-app preview, optionally at a page (e.g. the page a citation points to).
  openPreview: (target: PreviewTarget) => void;
};

export const VaultContext = createContext<VaultControls | null>(null);

// Opens the vault panel or a document preview from anywhere inside VaultProvider.
export function useVault(): VaultControls {
  const controls = useContext(VaultContext);
  if (!controls) throw new Error("useVault must be used inside VaultProvider");
  return controls;
}
