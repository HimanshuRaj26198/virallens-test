// Reads a ZIP file's central directory (names and sizes) without decompressing anything.
// Office files (.docx, .xlsx, .pptx, .ods) are ZIPs: this tells them apart by their contents,
// and reveals a "zip bomb" (a small file that expands to gigabytes) before any parser opens it.

export type ZipEntry = { name: string; compressedSize: number; uncompressedSize: number };

const LOCAL_HEADER_SIGNATURE = 0x04034b50;
const END_OF_DIRECTORY_SIGNATURE = 0x06054b50;
const DIRECTORY_ENTRY_SIGNATURE = 0x02014b50;
const END_OF_DIRECTORY_MIN_BYTES = 22;
// The end record may be followed by a comment of up to 65,535 bytes.
const END_OF_DIRECTORY_SEARCH_BYTES = END_OF_DIRECTORY_MIN_BYTES + 0xffff;
const DIRECTORY_ENTRY_FIXED_BYTES = 46;

export function looksLikeZip(bytes: Buffer): boolean {
  return bytes.length >= 4 && bytes.readUInt32LE(0) === LOCAL_HEADER_SIGNATURE;
}

function findEndOfDirectory(bytes: Buffer): number {
  const stop = Math.max(0, bytes.length - END_OF_DIRECTORY_SEARCH_BYTES);
  for (let offset = bytes.length - END_OF_DIRECTORY_MIN_BYTES; offset >= stop; offset -= 1) {
    if (bytes.readUInt32LE(offset) === END_OF_DIRECTORY_SIGNATURE) return offset;
  }
  return -1;
}

// Returns null when the bytes are not a readable ZIP (or use ZIP64, which no Office file under
// our size limit needs).
export function listZipEntries(bytes: Buffer): ZipEntry[] | null {
  if (!looksLikeZip(bytes)) return null;
  const end = findEndOfDirectory(bytes);
  if (end < 0) return null;
  const entryCount = bytes.readUInt16LE(end + 10);
  let offset = bytes.readUInt32LE(end + 16);
  if (offset === 0xffffffff) return null;

  const entries: ZipEntry[] = [];
  for (let index = 0; index < entryCount; index += 1) {
    if (offset + DIRECTORY_ENTRY_FIXED_BYTES > bytes.length) return null;
    if (bytes.readUInt32LE(offset) !== DIRECTORY_ENTRY_SIGNATURE) return null;
    const compressedSize = bytes.readUInt32LE(offset + 20);
    const uncompressedSize = bytes.readUInt32LE(offset + 24);
    const nameLength = bytes.readUInt16LE(offset + 28);
    const extraLength = bytes.readUInt16LE(offset + 30);
    const commentLength = bytes.readUInt16LE(offset + 32);
    const nameStart = offset + DIRECTORY_ENTRY_FIXED_BYTES;
    if (nameStart + nameLength > bytes.length) return null;
    entries.push({
      name: bytes.toString('utf8', nameStart, nameStart + nameLength),
      compressedSize,
      uncompressedSize,
    });
    offset = nameStart + nameLength + extraLength + commentLength;
  }
  return entries;
}
