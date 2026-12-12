"use client";

import { useId } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { FileTextIcon } from "@/components/ui/icons";
import type { PreviewTarget } from "../documents.types";
import { useDownloadDocument } from "../hooks/use-download-document";

type SourceFilePreviewProps = { target: PreviewTarget; onClose: () => void };

// Word, Excel, PowerPoint and text files have no pages to show. DocLens read their text
// directly, so the preview shows the cited place and passage, and offers the original file.
export function SourceFilePreview({ target, onClose }: SourceFilePreviewProps) {
  const download = useDownloadDocument();
  const passageId = useId();

  return (
    <Drawer
      open
      title={target.name}
      description={target.location ?? "Original file"}
      onClose={onClose}
    >
      <div className="flex flex-col gap-6">
        {target.excerpt && (
          <section aria-labelledby={passageId}>
            <h3 id={passageId} className="text-sm font-semibold text-slate-900">
              Cited passage{target.location ? ` · ${target.location}` : ""}
            </h3>
            <blockquote className="mt-2 rounded-2xl border-l-4 border-brand-300 bg-brand-50/60 px-4 py-3 text-sm leading-relaxed text-slate-700">
              {target.excerpt}
            </blockquote>
          </section>
        )}
        <div className="flex items-start gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600 ring-1 ring-slate-200">
          <FileTextIcon className="mt-0.5 size-4 shrink-0 text-slate-400" />
          <p>
            DocLens read this file&apos;s text directly. A page view is only available for PDFs;
            download the original to see it in full.
          </p>
        </div>
        {download.isError && (
          <Alert title="The download didn't start.">{download.error.message}</Alert>
        )}
        <Button
          variant="secondary"
          onClick={() => download.mutate({ documentId: target.documentId, name: target.name })}
          isLoading={download.isPending}
          loadingText="Downloading…"
          className="self-start"
        >
          Download original
        </Button>
      </div>
    </Drawer>
  );
}
