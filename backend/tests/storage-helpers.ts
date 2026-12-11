import { ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';

// Tests look inside the bucket directly to prove where files land and that deletes are real.
// Credentials come from the same .env the server uses.
process.loadEnvFile('.env');

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} must be set in backend/.env to run storage tests`);
  return value;
}

const apiUrl = new URL(requireEnv('S3_API'));
const bucket = process.env.S3_BUCKET || apiUrl.pathname.replace(/^\/+|\/+$/g, '');

const client = new S3Client({
  endpoint: `${apiUrl.protocol}//${apiUrl.host}`,
  region: process.env.S3_REGION || 'auto',
  credentials: {
    accessKeyId: requireEnv('S3_ACCESS_KEY_ID'),
    secretAccessKey: requireEnv('S3_ACCESS_KEY_SECRET'),
  },
});

// All object keys in the bucket that belong to this document.
export async function findStoredKeys(documentId: string): Promise<string[]> {
  const keys: string[] = [];
  let continuationToken: string | undefined;
  do {
    const page = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: 'users/',
        ContinuationToken: continuationToken,
      }),
    );
    for (const object of page.Contents ?? []) {
      if (object.Key?.includes(`/documents/${documentId}/`)) keys.push(object.Key);
    }
    continuationToken = page.NextContinuationToken;
  } while (continuationToken);
  return keys;
}
