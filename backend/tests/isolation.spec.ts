import { expect, test } from '@playwright/test';
import { THREADS, signedInContext } from './helpers';

// "Nobody else should ever see them, or anything taken from them." Conversations hold answers
// built from a user's documents, so another account must not be able to reach them at all, and
// must not even learn that they exist (404, never 403).
test.describe('conversations are private', () => {
  test("another user can't list, read, rename, ask in or delete your conversation", async ({
    playwright,
  }) => {
    const alice = await signedInContext(playwright);
    const bob = await signedInContext(playwright);
    const created = await alice.post(THREADS);
    expect(created.status()).toBe(201);
    const { thread } = (await created.json()).data;
    const path = `${THREADS}/${thread.id}`;

    expect((await (await bob.get(THREADS)).json()).data.total).toBe(0);
    expect((await bob.get(`${path}/messages`)).status()).toBe(404);
    expect((await bob.patch(path, { data: { title: 'mine now' } })).status()).toBe(404);
    // Rejected before any search or model call, as plain JSON rather than a stream.
    const ask = await bob.post(`${path}/messages`, { data: { question: 'What is in here?' } });
    expect(ask.status()).toBe(404);
    expect((await ask.json()).error.code).toBe('THREAD_NOT_FOUND');
    expect((await bob.delete(path)).status()).toBe(404);

    const alices = (await (await alice.get(THREADS)).json()).data;
    expect(alices.items.map((item: { id: string }) => item.id)).toEqual([thread.id]);
    expect(alices.items[0].title).not.toBe('mine now');

    await alice.delete(path);
    await alice.dispose();
    await bob.dispose();
  });

  test('conversation ids must be UUIDs', async ({ playwright }) => {
    const alice = await signedInContext(playwright);
    expect((await alice.get(`${THREADS}/not-a-uuid/messages`)).status()).toBe(400);
    await alice.dispose();
  });
});
