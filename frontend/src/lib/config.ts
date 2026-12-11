import { z } from "zod";

// Server-side configuration, read at build/start time by next.config.ts. The only place that
// reads process.env. Nothing here is exposed to the browser (no NEXT_PUBLIC_ variables).
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  BACKEND_URL: z
    .url({ error: "BACKEND_URL must be a full URL, e.g. http://localhost:4000" })
    .default("http://localhost:4000"),
});

const env = envSchema.parse(process.env);

export const serverConfig = {
  isDev: env.NODE_ENV === "development",
  backendUrl: env.BACKEND_URL.replace(/\/+$/, ""),
} as const;
