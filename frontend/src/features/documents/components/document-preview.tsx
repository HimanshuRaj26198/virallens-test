"use client";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";
import { isApiError } from "@/lib/api-client";
import { PDF_MIME_TYPE } from "@/lib/constants";
import type { PreviewTarget } from "../documents.types";
import { useDocumentFile } from "../hooks/use-document-file";
import { PdfViewer } from "./pdf-viewer";
import { SourceFilePreview } from "./source-file-preview";

type DocumentPreviewProps = { target: PreviewTarget; onClose: () => void };

export function DocumentPreview({ target, onClose }: DocumentPreviewProps) {
  return target.mimeType === PDF_MIME_TYPE ? (
    <PdfPreview target={target} onClose={onClose} />
  ) : (
    <SourceFilePreview target={target} onClose={onClose} />
  );
}

// Shown inside the app: the file is fetched through our own API (owner only) and drawn by
// pdf.js. It never opens the raw file in the browser or links to storage.
function PdfPreview({ target, onClose }: DocumentPreviewProps) {
  const file = useDocumentFile(target.documentId);

  return (
    <Drawer
      open
      size="xl"
      padded={false}
      title={target.name}
      description={target.page ? `Opened at page ${target.page}` : "PDF"}
      onClose={onClose}
    >
      {file.isPending && (
        <div className="grid place-items-center py-24 text-brand-600">
          <Spinner className="size-8" label="Loading the document" />
        </div>
      )}
      {file.isError && (
        <Alert className="m-6" title="We couldn't load this document.">
          <p>{isApiError(file.error) ? file.error.message : "Please try again."}</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={() => file.refetch()}>
            Try again
          </Button>
        </Alert>
      )}
      {file.data && <PdfViewer bytes={file.data} initialPage={target.page} />}
    </Drawer>
  );
}
