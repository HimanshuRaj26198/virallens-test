import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig, devices } from "@playwright/test";

// The suite always starts its OWN backend and frontend on separate ports, against a separate
// test database. It never reuses a running server: a developer's `npm run dev` points at their
// real database, and tests must never write there.
const WEB_PORT = process.env.E2E_WEB_PORT ?? "3100";
const API_PORT = process.env.E2E_API_PORT ?? "4100";
const baseURL = `http://localhost:${WEB_PORT}`;
const apiURL = `http://localhost:${API_PORT}`;

function readBackendEnv(): Record<string, string | undefined> {
  try {
    return parseEnv(readFileSync("../backend/.env", "utf8"));
  } catch {
    return {};
  }
}

const backendEnv = readBackendEnv();
const testDatabaseUri = process.env.MONGODB_URI_TEST ?? backendEnv.MONGODB_URI_TEST;
if (!testDatabaseUri || testDatabaseUri === backendEnv.MONGODB_URI) {
  throw new Error(
    "Set MONGODB_URI_TEST (env or backend/.env) to a separate test database. " +
      "E2E tests create users and documents and must not use the real one.",
  );
}

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  // Every test signs up (bcrypt cost 12, CPU-bound by design) while browsers, Next and the API
  // share one machine. Too many workers starve the CPU and requests time out.
  workers: Number(process.env.E2E_WORKERS ?? 3),
  forbidOnly: !!process.env.CI,
  reporter: "list",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      command: "node --import tsx --env-file=.env src/server.ts",
      cwd: "../backend",
      url: `${apiURL}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        PORT: API_PORT,
        NODE_ENV: "test",
        LOG_LEVEL: "warn",
        MONGODB_URI: testDatabaseUri,
        AUTH_RATE_LIMIT_MAX: "1000",
        UPLOAD_RATE_LIMIT_MAX: "1000",
      },
    },
    {
      // A production build: no on-demand compiling, and it can run next to a dev server.
      command: `npx next build && npx next start --port ${WEB_PORT}`,
      url: baseURL,
      reuseExistingServer: false,
      timeout: 300_000,
      env: { BACKEND_URL: apiURL },
    },
  ],
});
