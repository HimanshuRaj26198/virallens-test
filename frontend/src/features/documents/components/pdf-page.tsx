"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { PDF_PREVIEW } from "@/lib/constants";
import { isRenderCancelled } from "@/lib/pdf";

type PdfPageProps = {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  pageCount: number;
  width: number;
};

// One page, drawn on a canvas only once it's near the viewport, so a 300-page PDF doesn't render
// 300 canvases up front. It re-renders sharply when the width (zoom) changes.
export function PdfPage({ pdf, pageNumber, pageCount, width }: PdfPageProps) {
  const holderRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const [ratio, setRatio] = useState<number>(PDF_PREVIEW.DEFAULT_PAGE_RATIO);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const holder = holderRef.current;
    if (!holder) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setIsNearViewport(true);
        observer.disconnect();
      },
      { rootMargin: PDF_PREVIEW.PRERENDER_MARGIN },
    );
    observer.observe(holder);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isNearViewport || width <= 0) return;
    let cancelled = false;
    let task: RenderTask | null = null;

    pdf
      .getPage(pageNumber)
      .then((page) => {
        const canvas = canvasRef.current;
        if (cancelled || !canvas) return;
        const natural = page.getViewport({ scale: 1 });
        setRatio(natural.height / natural.width);
        const viewport = page.getViewport({ scale: width / natural.width });
        // Draw at the screen's pixel density so text stays crisp on high-DPI displays.
        const density = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * density);
        canvas.height = Math.floor(viewport.height * density);
        task = page.render({
          canvas,
          viewport,
          transform: density === 1 ? undefined : [density, 0, 0, density, 0, 0],
        });
        return task.promise;
      })
      .catch((error: unknown) => {
        if (!cancelled && !isRenderCancelled(error)) setFailed(true);
      });

    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdf, pageNumber, width, isNearViewport]);

  return (
    <div
      ref={holderRef}
      role="img"
      aria-label={`Page ${pageNumber} of ${pageCount}`}
      // Lets the viewer scroll straight to a cited page.
      data-page={pageNumber}
      className="relative mx-auto bg-white shadow-md ring-1 ring-slate-200"
      // Sized from the page itself, so the scroll position is right before pages render.
      style={{ width, height: Math.round(width * ratio) }}
    >
      <canvas ref={canvasRef} className="block size-full" />
      {failed && (
        <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-slate-500">
          Page {pageNumber} couldn&apos;t be displayed.
        </p>
      )}
    </div>
  );
}
