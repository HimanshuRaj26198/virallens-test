export type NewChunk = {
  userId: string;
  documentId: string;
  versionId: string;
  versionNumber: number;
  documentName: string;
  chunkIndex: number;
  pageStart: number;
  pageEnd: number;
  // Where the chunk is in a file without pages ("Sheet “Q3”, rows 2–26", "Slide 4"); null for
  // PDFs, whose page numbers say it.
  location: string | null;
  heading: string | null;
  text: string;
  embedding: number[];
};

export type RetrievedChunk = {
  id: string;
  documentId: string;
  versionNumber: number;
  documentName: string;
  pageStart: number;
  pageEnd: number;
  location: string | null;
  text: string;
  // Atlas cosine score: (1 + cosine similarity) / 2, between 0 and 1.
  score: number;
};

export type SearchResult = {
  // Only the chunks that cleared the relevance threshold, best first.
  chunks: RetrievedChunk[];
  bestScore: number | null;
};
