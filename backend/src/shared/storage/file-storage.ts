import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { USER_CODE } from '@shared/config/constants';
import { config } from '@shared/config/env';
import { AppError } from '@shared/errors/app-error';

export type StoredFile = {
  key: string;
  body: Buffer;
  contentType: string;
};

// The app's only door to object storage. Modules depend on this interface, not on the S3 SDK,
// so the provider can change without touching them.
export interface FileStorage {
  save(file: StoredFile): Promise<void>;
  // Idempotent: deleting a key that doesn't exist succeeds.
  delete(key: string): Promise<void>;
}

class S3FileStorage implements FileStorage {
  constructor(
    private readonly client: S3Client,
    private readonly bucket: string,
  ) {}

  async save({ key, body, contentType }: StoredFile): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        ContentLength: body.length,
      }),
    );
  }

  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
}

const { endpoint, bucket, region, accessKeyId, secretAccessKey } = config.storage;

export const fileStorage: FileStorage = new S3FileStorage(
  new S3Client({ endpoint, region, credentials: { accessKeyId, secretAccessKey } }),
  bucket,
);

const USER_CODE_PATTERN = new RegExp(
  `^${USER_CODE.PREFIX}[${USER_CODE.ALPHABET}]{${USER_CODE.LENGTH}}$`,
);
const SAFE_SEGMENT_PATTERN = /^[A-Za-z0-9._-]+$/;

// Every object a user owns lives under their own prefix, keyed by generated IDs only.
// Fails closed: a missing or malformed owner code would put the file outside any user's folder
// (e.g. "users//documents/..."), so it is a server error, never a silently wrong key.
export function buildUserFileKey(userCode: string, ...segments: string[]): string {
  const valid =
    USER_CODE_PATTERN.test(userCode) &&
    segments.length > 0 &&
    segments.every((segment) => SAFE_SEGMENT_PATTERN.test(segment));
  if (!valid) {
    throw new AppError(
      500,
      'INVALID_STORAGE_KEY',
      'The file could not be stored. Please try again.',
    );
  }
  return ['users', userCode, ...segments].join('/');
}
