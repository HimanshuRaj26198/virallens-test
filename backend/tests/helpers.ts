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
