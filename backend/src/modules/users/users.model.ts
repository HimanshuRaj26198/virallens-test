import { model, Schema } from 'mongoose';
import { AUTH_LIMITS } from '@shared/config/constants';

const userSchema = new Schema(
  {
    // Public, human-readable ID (e.g. USR-7KX4Q). Used as the user's storage folder.
    userCode: { type: String, required: true, immutable: true },
    name: { type: String, required: true, trim: true, maxlength: AUTH_LIMITS.NAME_MAX_LENGTH },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: AUTH_LIMITS.EMAIL_MAX_LENGTH,
    },
    // Never selected unless a query explicitly asks for it (login only).
    passwordHash: { type: String, required: true, select: false },
    // Incremented on logout to revoke every token issued before it.
    sessionVersion: { type: Number, required: true, default: 0 },
  },
  { timestamps: true, strict: 'throw', collection: 'users' },
);

userSchema.index({ email: 1 }, { unique: true });
// Partial so that users created before userCode existed don't collide as "null" duplicates
// before the startup backfill gives them a code.
userSchema.index(
  { userCode: 1 },
  { unique: true, partialFilterExpression: { userCode: { $type: 'string' } } },
);

export const UserModel = model('User', userSchema);
