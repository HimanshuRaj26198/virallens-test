export {
  activateChunksForVersion,
  deleteAllChunksForUser,
  deleteChunksForDocument,
  deleteChunksForVersion,
  insertChunks,
} from './retrieval.repository';
export { searchUserChunks } from './retrieval.service';
export { ensureVectorIndex } from './vector-index';
export type { NewChunk, RetrievedChunk, SearchResult } from './retrieval.types';
