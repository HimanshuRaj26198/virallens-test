import { randomUUID } from 'node:crypto';
import type { APIRequestContext, APIResponse } from '@playwright/test';

export const AUTH = '/api/v1/auth';
export const COOKIE_NAME = process.env.AUTH_COOKIE_NAME ?? 'dl_session';
export const VALID_PASSWORD = 'correct-horse-battery';

export type TestUser = { name: string; email: string; password: string };

export function newTestUser(): TestUser {
  return {
    name: 'Test User',
    email: `user-${randomUUID()}@example.test`,
    password: VALID_PASSWORD,
  };
}

export function signup(request: APIRequestContext, user: TestUser): Promise<APIResponse> {
  return request.post(`${AUTH}/signup`, { data: user });
}

export function login(
  request: APIRequestContext,
  credentials: { email: string; password: string },
): Promise<APIResponse> {
  return request.post(`${AUTH}/login`, { data: credentials });
}

export async function readSessionCookie(request: APIRequestContext): Promise<string | undefined> {
  const state = await request.storageState();
  return state.cookies.find((cookie) => cookie.name === COOKIE_NAME)?.value;
}

export const DOCUMENTS = '/api/v1/documents';
export const THREADS = '/api/v1/threads';
export const ACCOUNT = '/api/v1/account';

// A tiny but valid one-page PDF. The test server runs without the ingestion worker, so it stays
// "uploaded" and no model is ever called.
export const SAMPLE_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n' +
    '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj\n' +
    'trailer<</Root 1 0 R>>\n%%EOF\n',
);

export function uploadFile(
  request: APIRequestContext,
  file: { name: string; buffer: Buffer; mimeType?: string },
  path = DOCUMENTS,
) {
  return request.post(path, {
    multipart: {
      file: { name: file.name, mimeType: file.mimeType ?? 'application/pdf', buffer: file.buffer },
    },
  });
}

type PlaywrightApi = { request: { newContext: () => Promise<APIRequestContext> } };

export async function signedInContext(playwright: PlaywrightApi, user = newTestUser()) {
  const context = await playwright.request.newContext();
  await signup(context, user);
  return context;
}

// Tests use the real bucket, so each one removes what it uploaded.
export async function deleteAllDocuments(request: APIRequestContext) {
  const { items } = (await (await request.get(`${DOCUMENTS}?pageSize=100`)).json()).data;
  for (const doc of items) await request.delete(`${DOCUMENTS}/${doc.id}`);
}
