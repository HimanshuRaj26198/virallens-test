import type * as PdfJsModule from "pdfjs-dist";
import type { PDFDocumentLoadingTask } from "pdfjs-dist";

type PdfJs = typeof PdfJsModule;

let pdfjsPromise: Promise<PdfJs> | null = null;

// pdf.js is large, so it loads only when the first preview opens. PDFs are parsed in its worker,
// off the main thread. It draws pages onto a canvas and never runs JavaScript embedded in a PDF.
function loadPdfJs(): Promise<PdfJs> {
  pdfjsPromise ??= import("pdfjs-dist").then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerPort = new Worker(
      new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url),
      { type: "module" },
    );
    return pdfjs;
  });
  return pdfjsPromise;
}

export async function openPdf(bytes: ArrayBuffer): Promise<PDFDocumentLoadingTask> {
  const pdfjs = await loadPdfJs();
  // pdf.js takes ownership of the buffer it's given (it moves it to the worker), so it gets a
  // copy and the caller's bytes stay usable.
  return pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)), enableXfa: false });
}

export function isPasswordError(error: unknown): boolean {
  return error instanceof Error && error.name === "PasswordException";
}

export function isRenderCancelled(error: unknown): boolean {
  return error instanceof Error && error.name === "RenderingCancelledException";
}
