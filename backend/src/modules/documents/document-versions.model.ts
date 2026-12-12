import { model, Schema } from 'mongoose';
import { UPLOAD_LIMITS, VERSION_STATUSES } from '@shared/config/constants';

// One uploaded file of a document. At most one version per document is ready (active);
// older ones are superseded, and their chunks and stored file are deleted.
const documentVersionSchema = new Schema(
  {
    documentId: { type: Schema.Types.ObjectId, required: true, immutable: true },
    userId: { type: Schema.Types.ObjectId, required: true, immutable: true },
    versionNumber: { type: Number, required: true, min: 1, immutable: true },
    // Sanitized name of this upload, which may differ from the document's name.
    fileName: { type: String, required: true, maxlength: UPLOAD_LIMITS.DISPLAY_NAME_MAX_LENGTH },
    // Generated object key (users/<userCode>/documents/<id>/<fileId>.pdf). Never sent to clients.
    storageKey: { type: String, required: true, immutable: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    // SHA-256 of the file, for integrity checks and spotting re-uploads of the same file.
    sha256: { type: String, required: true },
    status: { type: String, enum: VERSION_STATUSES, required: true, default: 'uploaded' },
    failureReason: { type: String },
    pageCount: { type: Number, default: null },
    activatedAt: { type: Date, default: null },
  },
  { timestamps: true, strict: 'throw', collection: 'documentVersions' },
);

documentVersionSchema.index({ documentId: 1, versionNumber: 1 }, { unique: true });
documentVersionSchema.index({ userId: 1, documentId: 1 });

export const DocumentVersionModel = model('DocumentVersion', documentVersionSchema);
