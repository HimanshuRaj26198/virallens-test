import { model, Schema } from 'mongoose';
import { DOCUMENT_STATUSES, UPLOAD_LIMITS } from '@shared/config/constants';

const documentSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true, immutable: true },
    // Sanitized original file name, for display only.
    name: { type: String, required: true, maxlength: UPLOAD_LIMITS.DISPLAY_NAME_MAX_LENGTH },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    // SHA-256 of the file, for integrity checks and spotting re-uploads of the same file.
    sha256: { type: String, required: true },
    // Generated object key (users/<userCode>/documents/<id>/<fileId>.pdf). Never sent to clients.
    storageKey: { type: String, required: true, immutable: true },
    status: { type: String, enum: DOCUMENT_STATUSES, required: true, default: 'uploaded' },
    failureReason: { type: String },
  },
  { timestamps: true, strict: 'throw', collection: 'documents' },
);

// Every query is scoped by userId; listing is newest first.
documentSchema.index({ userId: 1, createdAt: -1 });

export const DocumentModel = model('Document', documentSchema);
