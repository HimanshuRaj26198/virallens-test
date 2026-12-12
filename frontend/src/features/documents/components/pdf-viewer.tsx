"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import { Alert } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { PDF_PREVIEW } from "@/lib/constants";
import { isPasswordError, openPdf } from "@/lib/pdf";
import { useElementWidth } from "../hooks/use-element-width";
import { PdfPage } from "./pdf-page";

const { MIN_ZOOM, MAX_ZOOM, ZOOM_STEP } = PDF_PREVIEW;

type PdfViewerProps = { bytes: ArrayBuffer; initialPage?: number };

// Jumps to `page` once, as soon as the pages are laid out.
function useScrollToPage(container: RefObject<HTMLDivElement | null>, page: number | undefined) {
  const done = useRef(false);
  useEffect(() => {
    if (!page || done.current) return;
    const target = container.current?.querySelector(`[data-page="${page}"]`);
    if (!target) return;
    target.scrollIntoView({ block: "start" });
    done.current = true;
  }, [container, page]);
}

function usePdf(bytes: ArrayBuffer) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let task: PDFDocumentLoadingTask | null = null;
    openPdf(bytes)
      .then((loadingTask) => {
        task = loadingTask;
        return loadingTask.promise;
      })
      .then((loaded) => {
        if (!cancelled) setPdf(loaded);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setError(
          isPasswordError(cause)
            ? "This PDF is password-protected, so it can't be previewed."
            : "This PDF couldn't be opened for preview.",
        );
      });
    return () => {
      cancelled = true;
      void task?.destroy();
    };
  }, [bytes]);

  return { pdf, error };
}

export function PdfViewer({ bytes, initialPage }: PdfViewerProps) {
  const { pdf, error } = usePdf(bytes);
  const pagesRef = useRef<HTMLDivElement>(null);
  const fitWidth = useElementWidth(pagesRef);
  const [zoom, setZoom] = useState(1);
  const pageWidth = Math.floor(fitWidth * zoom);
  useScrollToPage(pagesRef, pdf && pageWidth > 0 ? initialPage : undefined);

  const changeZoom = (delta: number) =>
    setZoom((current) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current + delta)));

  if (error) return <Alert className="m-6">{error}</Alert>;

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-2 backdrop-blur sm:px-6">
        <p className="text-sm text-slate-600">
          {pdf ? `${pdf.numPages} ${pdf.numPages === 1 ? "page" : "pages"}` : "Opening…"}
        </p>
        <div className="flex items-center gap-1" role="group" aria-label="Zoom">
          <ZoomButton
            label="Zoom out"
            disabled={zoom <= MIN_ZOOM}
            onClick={() => changeZoom(-ZOOM_STEP)}
          >
            −
          </ZoomButton>
          <span className="w-14 text-center text-sm tabular-nums text-slate-700" aria-live="polite">
            {Math.round(zoom * 100)}%
          </span>
          <ZoomButton
            label="Zoom in"
            disabled={zoom >= MAX_ZOOM}
            onClick={() => changeZoom(ZOOM_STEP)}
          >
            +
          </ZoomButton>
          <button
            type="button"
            onClick={() => setZoom(1)}
            disabled={zoom === 1}
            className="ml-1 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:text-slate-400 disabled:hover:bg-transparent"
          >
            Fit width
          </button>
        </div>
      </div>

      {/* Scrolls sideways when zoomed in past the panel's width. */}
      <div className="flex-1 overflow-x-auto bg-slate-100 px-4 py-6 sm:px-6">
        <div ref={pagesRef} className="w-full">
          {!pdf || pageWidth === 0 ? (
            <div className="grid place-items-center py-24 text-brand-600">
              <Spinner className="size-8" label="Opening the document" />
            </div>
          ) : (
            <div className="flex flex-col gap-4" style={{ width: pageWidth }}>
              {Array.from({ length: pdf.numPages }, (_, index) => (
                <PdfPage
                  key={index + 1}
                  pdf={pdf}
                  pageNumber={index + 1}
                  pageCount={pdf.numPages}
                  width={pageWidth}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

type ZoomButtonProps = {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: string;
};

function ZoomButton({ label, disabled, onClick, children }: ZoomButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-9 place-items-center rounded-lg text-lg font-semibold text-slate-700 hover:bg-slate-100 disabled:text-slate-300 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}
