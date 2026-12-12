import { defineConfig } from '@playwright/test';

// Tests always start their own API on a dedicated port, against a dedicated test database.
// They never reuse a running dev server, so they can't touch real data by accident.
const TEST_PORT = process.env.TEST_API_PORT ?? '4100';
const baseURL = `http://localhost:${TEST_PORT}`;

process.loadEnvFile('.env');
const testDatabaseUri = process.env.MONGODB_URI_TEST;
if (!testDatabaseUri) {
  throw new Error('Set MONGODB_URI_TEST to a separate, disposable test database to run API tests.');
}
if (testDatabaseUri === process.env.MONGODB_URI) {
  throw new Error('MONGODB_URI_TEST must not be the same database as MONGODB_URI.');
}

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL },
  webServer: {
    command: 'node --import tsx --env-file=.env src/server.ts',
    url: `${baseURL}/api/v1/health`,
    // Fail instead of silently testing whatever is already listening on the port.
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      PORT: TEST_PORT,
      NODE_ENV: 'test',
      LOG_LEVEL: 'warn',
      MONGODB_URI: testDatabaseUri,
      // Tests sign up many users from one IP.
      AUTH_RATE_LIMIT_MAX: '1000',
      UPLOAD_RATE_LIMIT_MAX: '1000',
      // API tests never call a model: uploads stay "uploaded" instead of being transcribed.
      INGESTION_WORKER_ENABLED: 'false',
    },
  },
});
