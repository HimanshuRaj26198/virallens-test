import { z } from "zod";

// Server-side configuration, read at build/start time by next.config.ts. The only place that
// reads process.env. Nothing here is exposed to the browser (no NEXT_PUBLIC_ variables).
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  BACKEND_URL: z
    .url({ error: "BACKEND_URL must be a full URL, e.g. http://localhost:4000" })
    .default("http://localhost:4000"),
  // Whether the site is served over HTTPS, so the browser may upgrade every request to it.
  // Defaults to on in production; a local production build on http://localhost turns it off.
  HTTPS_ONLY: z.enum(["true", "false"]).optional(),
  // Set by the Docker build: a self-contained server bundle with only the files it needs.
  NEXT_OUTPUT: z.enum(["standalone"]).optional(),
});

const env = envSchema.parse(process.env);

export const serverConfig = {
  isDev: env.NODE_ENV === "development",
  backendUrl: env.BACKEND_URL.replace(/\/+$/, ""),
  httpsOnly: env.HTTPS_ONLY ? env.HTTPS_ONLY === "true" : env.NODE_ENV === "production",
  standaloneOutput: env.NEXT_OUTPUT === "standalone",
} as const;
