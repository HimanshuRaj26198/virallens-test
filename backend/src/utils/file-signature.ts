const PDF_SIGNATURE = Buffer.from('%PDF-');
// The PDF spec allows the header to appear anywhere in the first 1024 bytes.
const PDF_HEADER_SEARCH_BYTES = 1024;

// Checks the file's actual bytes, not its name or the Content-Type the client claimed.
export function isPdf(content: Buffer): boolean {
  return content.subarray(0, PDF_HEADER_SEARCH_BYTES).includes(PDF_SIGNATURE);
}
