import type { LibraryDocument } from './document-directory';

// Describes the user's vault from its records (names, status, pages, summaries). Built by code,
// not by the model, so it can only ever list documents that really exist and are theirs.

function statusText(document: LibraryDocument): string {
  if (document.status === 'ready') {
    const parts = ['ready'];
    if (document.activeVersionNumber) parts.push(`version ${document.activeVersionNumber}`);
    if (document.pageCount) {
      parts.push(`${document.pageCount} ${document.pageCount === 1 ? 'page' : 'pages'}`);
    }
    return parts.join(', ');
  }
  if (document.status === 'failed') {
    return `couldn't be processed${document.failureReason ? `: ${document.failureReason}` : ''}`;
  }
  return "still being processed, so I can't answer from it yet";
}

function documentLine(document: LibraryDocument): string {
  const summary = document.status === 'ready' && document.summary ? ` ${document.summary}` : '';
  return `- **${document.name}** (${statusText(document)}).${summary}`;
}

export function describeLibrary(documents: LibraryDocument[]): string {
  if (!documents.length) {
    return 'Your vault is empty. Upload a document from the vault (PDF, Word, Excel, CSV, PowerPoint or text) and I can answer questions about it, showing where each answer comes from.';
  }
  const count = documents.length === 1 ? 'one document' : `${documents.length} documents`;
  const ready = documents.filter((document) => document.status === 'ready').length;
  const closing = ready
    ? 'Ask me anything about them and I will show where each answer comes from.'
    : 'I can answer questions once a document is ready.';
  // List items on consecutive lines, so they render as one Markdown list.
  const list = documents.map(documentLine).join('\n');
  return [`You have ${count} in your vault:`, list, closing].join('\n\n');
}
