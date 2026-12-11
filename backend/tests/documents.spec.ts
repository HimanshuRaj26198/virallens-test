import { expect, test, type APIRequestContext } from '@playwright/test';
import { newTestUser, signup } from './helpers';
import { findStoredKeys } from './storage-helpers';

const DOCUMENTS = '/api/v1/documents';

// A tiny but valid one-page PDF.
const SAMPLE_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n' +
    '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj\n' +
    'trailer<</Root 1 0 R>>\n%%EOF\n',
);

const STORAGE_KEY_PATTERN = (documentId: string) =>
  new RegExp(`^users/USR-[2-9A-HJKMNP-TV-Z]{5}/documents/${documentId}/[0-9a-f-]{36}\\.pdf$`);

type PlaywrightApi = { request: { newContext: () => Promise<APIRequestContext> } };

function uploadFile(
  request: APIRequestContext,
  file: { name: string; buffer: Buffer; mimeType?: string },
) {
  return request.post(DOCUMENTS, {
    multipart: {
      file: { name: file.name, mimeType: file.mimeType ?? 'application/pdf', buffer: file.buffer },
    },
  });
}

// Tests use the real bucket, so each one removes what it uploaded.
async function deleteAllDocuments(request: APIRequestContext) {
  const { items } = (await (await request.get(`${DOCUMENTS}?pageSize=100`)).json()).data;
  for (const doc of items) await request.delete(`${DOCUMENTS}/${doc.id}`);
}

async function signedInContext(playwright: PlaywrightApi) {
  const context = await playwright.request.newContext();
  await signup(context, newTestUser());
  return context;
}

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
      ['createdAt', 'failureReason', 'id', 'mimeType', 'name', 'sizeBytes', 'status'].sort(),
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
    expect((await response.json()).error.code).toBe('UNSUPPORTED_FILE_TYPE');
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
