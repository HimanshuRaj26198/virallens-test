import { model, Schema } from 'mongoose';

// One searchable piece of a document version. Chunks are written inactive and only become
// searchable when their version is activated, in the same transaction that removes the
// previous version's chunks.
const chunkSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true, immutable: true },
    documentId: { type: Schema.Types.ObjectId, required: true, immutable: true },
    versionId: { type: Schema.Types.ObjectId, required: true, immutable: true },
    // Copied from the document so citations can be built without a cross-module lookup.
    versionNumber: { type: Number, required: true, immutable: true },
    documentName: { type: String, required: true },
    chunkIndex: { type: Number, required: true, immutable: true },
    pageStart: { type: Number, required: true, min: 1 },
    // For files without pages, pageStart/pageEnd number their units (sections, row blocks,
    // slides) and this names the place for people; null for PDFs.
    pageEnd: { type: Number, required: true, min: 1 },
    location: { type: String, default: null },
    heading: { type: String },
    text: { type: String, required: true },
    // Never selected by default, and never sent to clients.
    embedding: { type: [Number], required: true, select: false },
    active: { type: Boolean, required: true, default: false },
  },
  { timestamps: true, strict: 'throw', collection: 'chunks' },
);

chunkSchema.index({ versionId: 1, chunkIndex: 1 }, { unique: true });
chunkSchema.index({ userId: 1, documentId: 1 });

export const ChunkModel = model('Chunk', chunkSchema);
