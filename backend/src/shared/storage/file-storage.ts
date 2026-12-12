import { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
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
export type StoredFileStream = { body: Readable; contentLength: number | undefined };

export interface FileStorage {
  save(file: StoredFile): Promise<void>;
  // Streams the file, so large files are never held in memory.
  read(key: string): Promise<StoredFileStream>;
  // Idempotent: deleting a key that doesn't exist succeeds.
  delete(key: string): Promise<void>;
  // Deletes every object under the prefix; returns how many were deleted.
  deleteAllUnder(prefix: string): Promise<number>;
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

  async read(key: string): Promise<StoredFileStream> {
    const response = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    // In Node the SDK returns a Readable; anything else means a misconfigured runtime.
    if (!(response.Body instanceof Readable)) {
      throw new AppError(500, 'STORAGE_READ_FAILED', 'The file could not be read.');
    }
    return { body: response.Body, contentLength: response.ContentLength };
  }

  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  // One object at a time rather than DeleteObjects: simpler, works on every S3-compatible
  // store, and an account rarely holds more than a few hundred files.
  async deleteAllUnder(prefix: string): Promise<number> {
    let deleted = 0;
    let continuationToken: string | undefined;
    do {
      const page = await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: prefix,
          ContinuationToken: continuationToken,
        }),
      );
      for (const object of page.Contents ?? []) {
        if (!object.Key) continue;
        await this.delete(object.Key);
        deleted += 1;
      }
      continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (continuationToken);
    return deleted;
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

// The folder holding everything a user owns, with a trailing slash so "USR-AB" can never match
// "USR-ABC". Fails closed on a malformed code, which could otherwise widen the prefix.
export function userFolderPrefix(userCode: string): string {
  if (!USER_CODE_PATTERN.test(userCode)) {
    throw new AppError(500, 'INVALID_STORAGE_KEY', 'The account folder could not be found.');
  }
  return `users/${userCode}/`;
}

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
