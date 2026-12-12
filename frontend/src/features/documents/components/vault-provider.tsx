"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Drawer } from "@/components/ui/drawer";
import type { PreviewTarget } from "../documents.types";
import { VaultContext } from "../hooks/use-vault";
import { DocumentList } from "./document-list";
import { DocumentPreview } from "./document-preview";
import { UploadDropzone } from "./upload-dropzone";

// Owns the vault panel and the document preview, so any part of the app (header, chat
// citations, the vault itself) opens the same ones.
export function VaultProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  const controls = useMemo(
    () => ({
      isOpen,
      open: () => setIsOpen(true),
      close: () => setIsOpen(false),
      openPreview: setPreview,
    }),
    [isOpen],
  );

  return (
    <VaultContext value={controls}>
      {children}
      <Drawer
        open={isOpen}
        onClose={controls.close}
        title="Your vault"
        description="Only you can see these files. DocLens answers from these documents and nothing else."
      >
        <div className="flex flex-col gap-8">
          <UploadDropzone />
          <DocumentList />
        </div>
      </Drawer>
      {/* Keyed so opening another document (or page) starts a fresh viewer. */}
      {preview && (
        <DocumentPreview
          key={`${preview.documentId}:${preview.page ?? preview.location ?? ""}`}
          target={preview}
          onClose={() => setPreview(null)}
        />
      )}
    </VaultContext>
  );
}
