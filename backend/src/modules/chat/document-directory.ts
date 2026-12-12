// What chat needs to answer questions about the vault itself ("what documents do I have?").
// The documents module already depends on chat (it redacts citations when a document is
// deleted), so chat can't import it back. Instead chat declares this function and server.ts,
// the composition root, plugs the documents module in at startup.

export type LibraryDocument = {
  name: string;
  status: 'uploaded' | 'processing' | 'ready' | 'failed';
  failureReason: string | null;
  activeVersionNumber: number | null;
  pageCount: number | null;
  summary: string | null;
};

type DocumentDirectory = (userId: string) => Promise<LibraryDocument[]>;

let directory: DocumentDirectory | null = null;

export function setDocumentDirectory(lookup: DocumentDirectory): void {
  directory = lookup;
}

// Always scoped to one user: the lookup filters by userId like every documents query.
export async function listLibrary(userId: string): Promise<LibraryDocument[]> {
  if (!directory) throw new Error('The document directory was not set at startup');
  return directory(userId);
}
