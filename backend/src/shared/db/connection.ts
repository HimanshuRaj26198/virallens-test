import mongoose from 'mongoose';
import { config } from '@shared/config/env';
import { logger } from '@shared/logger/logger';

const SERVER_SELECTION_TIMEOUT_MS = 10_000;

// Strips query operators ($gt, $ne…) from filters, so request data can never become a query.
mongoose.set('sanitizeFilter', true);
mongoose.set('strictQuery', true);

export async function connectDatabase(): Promise<void> {
  await mongoose.connect(config.mongoUri, {
    serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS,
  });
  logger.info('Connected to MongoDB');
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  logger.info('Disconnected from MongoDB');
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected;
}

const DUPLICATE_KEY_CODE = 11000;

// With `field`, only matches a duplicate on that field (e.g. 'email' vs 'userCode').
export function isDuplicateKeyError(error: unknown, field?: string): boolean {
  if (typeof error !== 'object' || error === null) return false;
  if (!('code' in error) || error.code !== DUPLICATE_KEY_CODE) return false;
  if (!field) return true;
  const keyPattern: unknown = 'keyPattern' in error ? error.keyPattern : undefined;
  return typeof keyPattern === 'object' && keyPattern !== null && field in keyPattern;
}

export function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id) && /^[a-f0-9]{24}$/i.test(id);
}
