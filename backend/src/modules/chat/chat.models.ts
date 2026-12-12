import { randomUUID } from 'node:crypto';
import { model, Schema } from 'mongoose';
import { ANSWER_OUTCOMES, CHAT_LIMITS } from '@shared/config/constants';

// A conversation. Its id is a random UUID made by the server: it is the LangGraph thread_id,
// and it never reveals anything (unlike an ObjectId, which encodes its creation time).
const threadSchema = new Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    userId: { type: Schema.Types.ObjectId, required: true, immutable: true },
    title: { type: String, required: true, maxlength: CHAT_LIMITS.THREAD_TITLE_MAX_LENGTH },
    // Whether the title is still the placeholder, to be replaced by the first question.
    titleIsDefault: { type: Boolean, required: true, default: true },
    lastMessageAt: { type: Date, required: true, default: () => new Date() },
  },
  { timestamps: true, strict: 'throw', collection: 'threads' },
);

threadSchema.index({ userId: 1, lastMessageAt: -1 });

const citationSchema = new Schema(
  {
    marker: { type: Number, required: true },
    documentId: { type: Schema.Types.ObjectId, required: true },
    documentName: { type: String, required: true },
    versionNumber: { type: Number, required: true },
    pageStart: { type: Number, required: true },
    pageEnd: { type: Number, required: true },
    location: { type: String, default: null },
    // Set to null when the document is deleted: the citation then only says "source deleted".
    snippet: { type: String, default: null },
    sourceDeleted: { type: Boolean, required: true, default: false },
  },
  { _id: false },
);

const messageSchema = new Schema(
  {
    threadId: { type: String, required: true, immutable: true },
    userId: { type: Schema.Types.ObjectId, required: true, immutable: true },
    role: { type: String, enum: ['user', 'assistant'], required: true, immutable: true },
    content: { type: String, required: true },
    outcome: { type: String, enum: ANSWER_OUTCOMES },
    citations: { type: [citationSchema], default: [] },
    // The answer quoted a document that has since been deleted, so its text was removed.
    redacted: { type: Boolean, required: true, default: false },
  },
  { timestamps: true, strict: 'throw', collection: 'messages' },
);

messageSchema.index({ userId: 1, threadId: 1, createdAt: 1 });
messageSchema.index({ userId: 1, 'citations.documentId': 1 });

export const ThreadModel = model('Thread', threadSchema);
export const MessageModel = model('Message', messageSchema);
