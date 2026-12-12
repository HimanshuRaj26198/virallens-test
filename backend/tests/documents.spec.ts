import { expect, test } from '@playwright/test';
import {
  DOCUMENTS,
  SAMPLE_PDF,
  deleteAllDocuments,
  newTestUser,
  signedInContext,
  signup,
  uploadFile,
} from './helpers';
import { findStoredKeys } from './storage-helpers';

const STORAGE_KEY_PATTERN = (documentId: string) =>
  new RegExp(`^users/USR-[2-9A-HJKMNP-TV-Z]{5}/documents/${documentId}/[0-9a-f-]{36}\\.pdf$`);

test.describe('uploading', () => {
  test('stores the PDF under the user folder and returns a safe summary', async ({ request }) => {
    await signup(request, newTestUser());
    const response = await uploadFile(request, {
      name: 'Vendor Agreement.pdf',
      buffer: SAMPLE_PDF,
    });

    expect(response.status()).toBe(201);
    const { document } = (await response.json()).data;
    expect(document).toMatchObject({
      name: 'Vendor Agreement.pdf',
      mimeType: 'application/pdf',
      sizeBytes: SAMPLE_PDF.length,
      status: 'uploaded',
    });
    // Internal fields (storage key, checksum, owner) never reach the client.
    expect(Object.keys(document).sort()).toEqual(
      [
        'activeVersionNumber',
        'createdAt',
        'failureReason',
        'id',
        'mimeType',
        'name',
        'pageCount',
        'pendingVersion',
        'sizeBytes',
        'status',
        'suggestedQuestions',
        'summary',
        'updatedAt',
        'versionCount',
      ].sort(),
    );

    const keys = await findStoredKeys(document.id);
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(STORAGE_KEY_PATTERN(document.id));

    await deleteAllDocuments(request);
  });

  test('keeps non-English file names intact and strips any path', async ({ request }) => {
    await signup(request, newTestUser());
    const response = await uploadFile(request, {
      name: '../../Café rapport – रिपोर्ट.pdf',
      buffer: SAMPLE_PDF,
    });
    expect(response.status()).toBe(201);
    expect((await response.json()).data.document.name).toBe('Café rapport – रिपोर्ट.pdf');

    await deleteAllDocuments(request);
  });

  test('checks the real file content, not the name or claimed type', async ({ request }) => {
    await signup(request, newTestUser());
    const response = await uploadFile(request, {
      name: 'not-really.pdf',
      buffer: Buffer.from('just some text pretending to be a PDF'),
    });
    expect(response.status()).toBe(415);
    expect((await response.json()).error.code).toBe('FILE_TYPE_MISMATCH');

    const unsupported = await uploadFile(request, {
      name: 'program.exe',
      buffer: Buffer.from('MZ binary'),
      mimeType: 'application/octet-stream',
    });
    expect(unsupported.status()).toBe(415);
    expect((await unsupported.json()).error.code).toBe('UNSUPPORTED_FILE_TYPE');
  });

  test('accepts other document formats and stores them with their own type', async ({
    request,
  }) => {
    await signup(request, newTestUser());
    const response = await uploadFile(request, {
      name: 'payments.csv',
      buffer: Buffer.from('Invoice,Amount\nINV-1,1000\n'),
      mimeType: 'text/csv',
    });
    expect(response.status()).toBe(201);
    const { document } = (await response.json()).data;
    expect(document.mimeType).toBe('text/csv');
    const keys = await findStoredKeys(document.id);
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/\.csv$/);

    await deleteAllDocuments(request);
  });

  test('rejects missing, empty and oversized files', async ({ request }) => {
    await signup(request, newTestUser());

    const missing = await request.post(DOCUMENTS, { multipart: { note: 'no file here' } });
    expect((await missing.json()).error.code).toBe('FILE_REQUIRED');

    const empty = await uploadFile(request, { name: 'empty.pdf', buffer: Buffer.alloc(0) });
    expect((await empty.json()).error.code).toBe('EMPTY_FILE');

    const huge = Buffer.concat([SAMPLE_PDF, Buffer.alloc(26 * 1024 * 1024)]);
    const tooLarge = await uploadFile(request, { name: 'huge.pdf', buffer: huge });
    expect(tooLarge.status()).toBe(413);
    expect((await tooLarge.json()).error.code).toBe('FILE_TOO_LARGE');
  });

  test('requires a signed-in user', async ({ playwright }) => {
    const anonymous = await playwright.request.newContext();
    const response = await uploadFile(anonymous, { name: 'a.pdf', buffer: SAMPLE_PDF });
    expect(response.status()).toBe(401);
    await anonymous.dispose();
  });
});

test.describe('listing and deleting', () => {
  test('lists only your own documents, newest first, with pagination', async ({ playwright }) => {
    const alice = await signedInContext(playwright);
    const bob = await signedInContext(playwright);

    await uploadFile(alice, { name: 'first.pdf', buffer: SAMPLE_PDF });
    await uploadFile(alice, { name: 'second.pdf', buffer: SAMPLE_PDF });

    const page = (await (await alice.get(`${DOCUMENTS}?page=1&pageSize=1`)).json()).data;
    expect(page).toMatchObject({ page: 1, pageSize: 1, total: 2 });
    expect(page.items.map((doc: { name: string }) => doc.name)).toEqual(['second.pdf']);

    const bobs = (await (await bob.get(DOCUMENTS)).json()).data;
    expect(bobs.total).toBe(0);

    await deleteAllDocuments(alice);
    await alice.dispose();
    await bob.dispose();
  });

  test("another user can't delete your document, and can't tell it exists", async ({
    playwright,
  }) => {
    const alice = await signedInContext(playwright);
    const bob = await signedInContext(playwright);
    const { document } = (
      await (await uploadFile(alice, { name: 'private.pdf', buffer: SAMPLE_PDF })).json()
    ).data;

    const attempt = await bob.delete(`${DOCUMENTS}/${document.id}`);
    expect(attempt.status()).toBe(404);
    expect(await findStoredKeys(document.id)).toHaveLength(1);
    expect((await (await alice.get(DOCUMENTS)).json()).data.total).toBe(1);

    await deleteAllDocuments(alice);
    await alice.dispose();
    await bob.dispose();
  });

  test("another user can't read, download or replace your document", async ({ playwright }) => {
    const alice = await signedInContext(playwright);
    const bob = await signedInContext(playwright);
    const { document } = (
      await (await uploadFile(alice, { name: 'private.pdf', buffer: SAMPLE_PDF })).json()
    ).data;

    expect((await bob.get(`${DOCUMENTS}/${document.id}`)).status()).toBe(404);
    expect((await bob.get(`${DOCUMENTS}/${document.id}/file`)).status()).toBe(404);
    const replace = await uploadFile(
      bob,
      { name: 'swap.pdf', buffer: SAMPLE_PDF },
      `${DOCUMENTS}/${document.id}/versions`,
    );
    expect(replace.status()).toBe(404);
    expect(await findStoredKeys(document.id)).toHaveLength(1);

    await deleteAllDocuments(alice);
    await alice.dispose();
    await bob.dispose();
  });

  test('delete removes the record and the stored file', async ({ request }) => {
    await signup(request, newTestUser());
    const { document } = (
      await (await uploadFile(request, { name: 'to-delete.pdf', buffer: SAMPLE_PDF })).json()
    ).data;

    const response = await request.delete(`${DOCUMENTS}/${document.id}`);
    expect(response.status()).toBe(204);
    expect((await (await request.get(DOCUMENTS)).json()).data.total).toBe(0);
    expect(await findStoredKeys(document.id)).toHaveLength(0);

    expect((await request.delete(`${DOCUMENTS}/${document.id}`)).status()).toBe(404);
  });

  test('rejects malformed document ids', async ({ request }) => {
    await signup(request, newTestUser());
    expect((await request.delete(`${DOCUMENTS}/not-an-id`)).status()).toBe(400);
  });
});
