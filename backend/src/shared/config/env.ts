import { z } from 'zod';

// The only place in the app that reads process.env. Everything else imports `config`.
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  TRUST_PROXY: z.coerce.number().int().min(0).default(1),
  // Secure (HTTPS-only) session cookie. Defaults to on in production. Browsers accept Secure
  // cookies from http://localhost, so only turn this off to reach a production build over plain
  // HTTP from another machine.
  COOKIE_SECURE: z.enum(['true', 'false']).optional(),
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
  // OpenAI: answers, page transcription, summaries and embeddings. Model names are config so
  // they can change without a code change.
  OPENAI_API_KEY: z
    .string()
    .trim()
    .min(1, 'OPENAI_API_KEY is required. Add your OpenAI API key to backend/.env'),
  OPENAI_CHAT_MODEL: z.string().trim().min(1).default('gpt-6.2-sol'),
  OPENAI_EXTRACTION_MODEL: z.string().trim().min(1).default('gpt-6.1-terra'),
  OPENAI_EMBEDDING_MODEL: z.string().trim().min(1).default('text-embedding-3-small'),
  OPENAI_EMBEDDING_DIMENSIONS: z.coerce.number().int().positive().default(1536),
  // Relevance gate: chunks scoring below this never reach the model. Atlas reports cosine
  // similarity as (1 + cos) / 2, so 0.5 means "unrelated" and 1 means "identical".
  RAG_MIN_SCORE: z.coerce.number().min(0.5).max(1).default(0.68),
  RAG_TOP_K: z.coerce.number().int().min(1).max(20).default(6),
  CHAT_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  // The ingestion worker runs inside the API process; set false to run the API alone.
  INGESTION_WORKER_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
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
  cookieSecure: env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : env.NODE_ENV === 'production',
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
  llm: {
    apiKey: env.OPENAI_API_KEY,
    chatModel: env.OPENAI_CHAT_MODEL,
    extractionModel: env.OPENAI_EXTRACTION_MODEL,
    embeddingModel: env.OPENAI_EMBEDDING_MODEL,
    embeddingDimensions: env.OPENAI_EMBEDDING_DIMENSIONS,
  },
  rag: {
    minScore: env.RAG_MIN_SCORE,
    topK: env.RAG_TOP_K,
  },
  chat: {
    rateLimitMax: env.CHAT_RATE_LIMIT_MAX,
  },
  ingestion: {
    workerEnabled: env.INGESTION_WORKER_ENABLED,
  },
} as const;
