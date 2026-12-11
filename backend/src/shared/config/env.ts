import { z } from 'zod';

// The only place in the app that reads process.env. Everything else imports `config`.
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  TRUST_PROXY: z.coerce.number().int().min(0).default(1),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  MONGODB_URI: z
    .string()
    .trim()
    .min(1, 'MONGODB_URI is required. Add your MongoDB connection string to backend/.env'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_EXPIRES_IN_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(60 * 60 * 24 * 7),
  AUTH_COOKIE_NAME: z
    .string()
    .regex(/^[A-Za-z0-9_-]+$/, 'AUTH_COOKIE_NAME may only contain letters, digits, _ and -')
    .default('dl_session'),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  UPLOAD_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  // S3-compatible object storage (Cloudflare R2). S3_API may end with the bucket name
  // (as R2's dashboard shows it); S3_BUCKET, if set, takes precedence.
  S3_API: z.url({ error: 'S3_API must be the full S3 endpoint URL of your bucket' }),
  S3_BUCKET: z.string().trim().optional(),
  S3_REGION: z.string().trim().default('auto'),
  S3_ACCESS_KEY_ID: z.string().trim().min(1, 'S3_ACCESS_KEY_ID is required'),
  S3_ACCESS_KEY_SECRET: z.string().trim().min(1, 'S3_ACCESS_KEY_SECRET is required'),
});

type Env = z.infer<typeof envSchema>;

function resolveStorage(env: Env) {
  const apiUrl = new URL(env.S3_API);
  const bucketFromPath = apiUrl.pathname.replace(/^\/+|\/+$/g, '');
  const bucket = env.S3_BUCKET || bucketFromPath;
  if (!bucket) {
    process.stderr.write(
      'Invalid environment configuration:\n  - S3_BUCKET: set S3_BUCKET or end S3_API with /<bucket>\n',
    );
    process.exit(1);
  }
  return {
    endpoint: `${apiUrl.protocol}//${apiUrl.host}`,
    bucket,
    region: env.S3_REGION,
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_ACCESS_KEY_SECRET,
  };
}

function loadEnv(): Env {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    // The logger depends on config, so startup errors go straight to stderr.
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    process.stderr.write(`Invalid environment configuration:\n${problems}\n`);
    process.exit(1);
  }
  return result.data;
}

const env = loadEnv();

export const config = {
  env: env.NODE_ENV,
  isProduction: env.NODE_ENV === 'production',
  port: env.PORT,
  trustProxy: env.TRUST_PROXY,
  logLevel: env.LOG_LEVEL,
  mongoUri: env.MONGODB_URI,
  auth: {
    jwtSecret: env.JWT_SECRET,
    jwtExpiresInSeconds: env.JWT_EXPIRES_IN_SECONDS,
    cookieName: env.AUTH_COOKIE_NAME,
    rateLimitMax: env.AUTH_RATE_LIMIT_MAX,
  },
  uploads: {
    rateLimitMax: env.UPLOAD_RATE_LIMIT_MAX,
  },
  storage: resolveStorage(env),
} as const;
