import { expect, test } from '@playwright/test';
import { AUTH, COOKIE_NAME, login, newTestUser, readSessionCookie, signup } from './helpers';

test.describe('signup', () => {
  test('creates an account, sets a secure session cookie and returns no secrets', async ({
    request,
  }) => {
    const user = newTestUser();
    const response = await signup(request, user);

    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.data.user).toMatchObject({ name: user.name, email: user.email });
    expect(body.data.user.userCode).toMatch(/^USR-[2-9A-HJKMNP-TV-Z]{5}$/);
    expect(JSON.stringify(body)).not.toMatch(/password|token|sessionVersion/i);

    const setCookie = response.headers()['set-cookie'] ?? '';
    expect(setCookie).toContain(`${COOKIE_NAME}=`);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);

    const me = await request.get(`${AUTH}/me`);
    expect(me.status()).toBe(200);
    const meUser = (await me.json()).data.user;
    expect(meUser.email).toBe(user.email);
    expect(meUser.userCode).toBe(body.data.user.userCode);
  });

  test('rejects a duplicate email, ignoring case and whitespace', async ({ request }) => {
    const user = newTestUser();
    await signup(request, user);

    const duplicate = await signup(request, {
      ...user,
      email: `  ${user.email.toUpperCase()}  `,
    });
    expect(duplicate.status()).toBe(409);
    expect((await duplicate.json()).error.code).toBe('EMAIL_TAKEN');
  });

  test('validates every field and rejects unknown fields', async ({ request }) => {
    const response = await request.post(`${AUTH}/signup`, {
      data: { name: '', email: 'not-an-email', password: 'short', role: 'admin' },
    });
    expect(response.status()).toBe(400);
    const { error } = await response.json();
    expect(error.code).toBe('VALIDATION_ERROR');
    const fields = error.details.map((detail: { field: string }) => detail.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  test('rejects passwords longer than 72 bytes (bcrypt would silently truncate them)', async ({
    request,
  }) => {
    const response = await signup(request, { ...newTestUser(), password: 'é'.repeat(40) });
    expect(response.status()).toBe(400);
  });
});

test.describe('login', () => {
  test('logs in with the right password', async ({ request, playwright }) => {
    const user = newTestUser();
    await signup(request, user);

    const fresh = await playwright.request.newContext();
    const response = await login(fresh, {
      email: user.email.toUpperCase(),
      password: user.password,
    });
    expect(response.status()).toBe(200);
    expect((await fresh.get(`${AUTH}/me`)).status()).toBe(200);
    await fresh.dispose();
  });

  test('gives the same answer for a wrong password and an unknown email', async ({ request }) => {
    const user = newTestUser();
    await signup(request, user);

    const wrongPassword = await login(request, { email: user.email, password: 'wrong-password' });
    const unknownEmail = await login(request, { email: newTestUser().email, password: 'x' });

    expect(wrongPassword.status()).toBe(401);
    expect(unknownEmail.status()).toBe(401);
    expect((await wrongPassword.json()).error).toEqual((await unknownEmail.json()).error);
  });

  test('ignores query operators sent instead of an email (NoSQL injection)', async ({
    request,
  }) => {
    const response = await request.post(`${AUTH}/login`, {
      data: { email: { $ne: null }, password: 'anything' },
    });
    expect(response.status()).toBe(400);
  });
});

test.describe('session', () => {
  test('rejects requests without a session or with a tampered one', async ({ playwright }) => {
    const anonymous = await playwright.request.newContext();
    expect((await anonymous.get(`${AUTH}/me`)).status()).toBe(401);

    const tampered = await playwright.request.newContext({
      extraHTTPHeaders: { cookie: `${COOKIE_NAME}=not.a.real-token` },
    });
    const response = await tampered.get(`${AUTH}/me`);
    expect(response.status()).toBe(401);
    expect(response.headers()['set-cookie'] ?? '').toContain(`${COOKIE_NAME}=;`);

    await anonymous.dispose();
    await tampered.dispose();
  });

  test('logout revokes the session, including copies of the old cookie', async ({
    request,
    playwright,
  }) => {
    await signup(request, newTestUser());
    const oldCookie = await readSessionCookie(request);
    expect(oldCookie).toBeTruthy();

    const logout = await request.post(`${AUTH}/logout`);
    expect(logout.status()).toBe(204);
    expect((await request.get(`${AUTH}/me`)).status()).toBe(401);

    const replay = await playwright.request.newContext({
      extraHTTPHeaders: { cookie: `${COOKIE_NAME}=${oldCookie}` },
    });
    expect((await replay.get(`${AUTH}/me`)).status()).toBe(401);
    await replay.dispose();
  });

  test('logout succeeds even without a session', async ({ playwright }) => {
    const anonymous = await playwright.request.newContext();
    expect((await anonymous.post(`${AUTH}/logout`)).status()).toBe(204);
    await anonymous.dispose();
  });
});

test.describe('request hardening', () => {
  test('rejects form-encoded posts (CSRF protection)', async ({ request }) => {
    const user = newTestUser();
    const response = await request.post(`${AUTH}/login`, {
      form: { email: user.email, password: user.password },
    });
    expect(response.status()).toBe(415);
  });

  test('returns a clean error for malformed JSON', async ({ request }) => {
    const response = await request.post(`${AUTH}/login`, {
      headers: { 'content-type': 'application/json' },
      data: '{"email":',
    });
    expect(response.status()).toBe(400);
    expect((await response.json()).error.code).toBe('INVALID_JSON');
  });

  test('API responses are never cached', async ({ request }) => {
    const response = await request.get(`${AUTH}/me`);
    expect(response.headers()['cache-control']).toBe('no-store');
  });
});
