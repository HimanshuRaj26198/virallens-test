import { expect, test } from '@playwright/test';
import {
  ACCOUNT,
  AUTH,
  COOKIE_NAME,
  DOCUMENTS,
  SAMPLE_PDF,
  THREADS,
  deleteAllDocuments,
  login,
  newTestUser,
  readSessionCookie,
  signedInContext,
  signup,
  uploadFile,
} from './helpers';
import { findStoredKeys } from './storage-helpers';

// "When I delete something, I expect it to be gone": that includes the whole account.
test.describe('deleting an account', () => {
  test('needs the password, and a wrong one changes nothing', async ({ playwright }) => {
    const user = newTestUser();
    const context = await signedInContext(playwright, user);
    await uploadFile(context, { name: 'kept.pdf', buffer: SAMPLE_PDF });

    const wrong = await context.delete(ACCOUNT, { data: { password: 'not-my-password' } });
    expect(wrong.status()).toBe(400);
    expect((await wrong.json()).error.code).toBe('INVALID_PASSWORD');
    const missing = await context.delete(ACCOUNT, { data: {} });
    expect(missing.status()).toBe(400);

    // Still signed in, with everything in place.
    expect((await context.get(`${AUTH}/me`)).status()).toBe(200);
    expect((await (await context.get(DOCUMENTS)).json()).data.total).toBe(1);

    await deleteAllDocuments(context);
    await context.delete(ACCOUNT, { data: { password: user.password } });
    await context.dispose();
  });

  test('removes the user, their files, documents and conversations', async ({ playwright }) => {
    const user = newTestUser();
    const context = await signedInContext(playwright, user);
    const { document } = (
      await (await uploadFile(context, { name: 'gone.pdf', buffer: SAMPLE_PDF })).json()
    ).data;
    await context.post(THREADS);
    expect(await findStoredKeys(document.id)).toHaveLength(1);
    const oldCookie = await readSessionCookie(context);

    const response = await context.delete(ACCOUNT, { data: { password: user.password } });
    expect(response.status()).toBe(204);

    // Stored file gone, session over, login impossible.
    expect(await findStoredKeys(document.id)).toHaveLength(0);
    expect(await readSessionCookie(context)).toBeFalsy();
    const replay = await playwright.request.newContext({
      extraHTTPHeaders: { Cookie: `${COOKIE_NAME}=${oldCookie ?? ''}` },
    });
    expect((await replay.get(`${AUTH}/me`)).status()).toBe(401);
    expect((await login(replay, user)).status()).toBe(401);

    // The email is free again, and the new account starts empty.
    const fresh = await playwright.request.newContext();
    expect((await signup(fresh, user)).status()).toBe(201);
    expect((await (await fresh.get(DOCUMENTS)).json()).data.total).toBe(0);
    expect((await (await fresh.get(THREADS)).json()).data.total).toBe(0);
    await fresh.delete(ACCOUNT, { data: { password: user.password } });

    await Promise.all([context.dispose(), replay.dispose(), fresh.dispose()]);
  });

  test('requires a signed-in user', async ({ playwright }) => {
    const anonymous = await playwright.request.newContext();
    const response = await anonymous.delete(ACCOUNT, { data: { password: 'anything' } });
    expect(response.status()).toBe(401);
    await anonymous.dispose();
  });
});
