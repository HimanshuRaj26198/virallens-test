import { expect, test, type Page } from "@playwright/test";
import { newUser, openVault, pdfFile, signUp } from "./helpers";

// Uploads land in real object storage; remove whatever a test left behind.
async function deleteAllDocuments(page: Page) {
  const response = await page.request.get("/api/v1/documents?pageSize=100");
  const body = (await response.json()) as { data: { items: { id: string }[] } };
  for (const { id } of body.data.items) {
    await page.request.delete(`/api/v1/documents/${id}`);
  }
}

function uploadInput(page: Page) {
  return page.getByLabel("Choose files");
}

test("upload a PDF, see it listed, then delete it through the confirmation", async ({ page }) => {
  await signUp(page, newUser());
  await openVault(page);
  await expect(page.getByText("No documents yet. Upload a PDF to get started.")).toBeVisible();
  await expect(
    page.getByText(/PDF, Word, Excel, CSV, PowerPoint, text or Markdown, up to 25 MB each/),
  ).toBeVisible();

  await uploadInput(page).setInputFiles(pdfFile("Quarterly report.pdf"));

  const list = page.getByRole("dialog", { name: "Your vault" }).getByRole("list");
  const row = list.getByRole("listitem").filter({ hasText: "Quarterly report.pdf" });
  await expect(row).toBeVisible();
  await expect(row.getByText("Uploaded")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your documents (1)" })).toBeVisible();

  // Cancel keeps the document.
  await row.getByRole("button", { name: "Delete Quarterly report.pdf" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete this document?" });
  await expect(dialog).toContainText("permanently removed");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(row).toBeVisible();

  // Confirm removes it.
  await row.getByRole("button", { name: "Delete Quarterly report.pdf" }).click();
  await dialog.getByRole("button", { name: "Delete permanently" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("No documents yet. Upload a PDF to get started.")).toBeVisible();

  await page.reload();
  await openVault(page);
  await expect(page.getByText("No documents yet. Upload a PDF to get started.")).toBeVisible();
});

// Uploads pass through the Next.js /api rewrite, which can cap request bodies (10 MB when
// proxy.ts runs on the route). A 20 MB file must arrive whole.
test("a large PDF uploads in full through the frontend proxy", async ({ page }) => {
  await signUp(page, newUser());
  await openVault(page);
  const header = Buffer.from("%PDF-1.4\n");
  const buffer = Buffer.concat([header, Buffer.alloc(20 * 1024 * 1024 - header.length, 0x20)]);

  try {
    await uploadInput(page).setInputFiles({ name: "big.pdf", mimeType: "application/pdf", buffer });
    const row = page.getByRole("listitem").filter({ hasText: "big.pdf" });
    await expect(row).toContainText("20 MB", { timeout: 45_000 });
  } finally {
    await deleteAllDocuments(page);
  }
});

test("a non-PDF file is rejected before upload", async ({ page }) => {
  await signUp(page, newUser());
  await openVault(page);

  await uploadInput(page).setInputFiles({
    name: "photo.png",
    mimeType: "image/png",
    buffer: Buffer.from("not a document"),
  });

  await expect(
    page.getByRole("alert").filter({ hasText: "isn't a supported file type" }),
  ).toBeVisible();
  await expect(page.getByText("No documents yet. Upload a file to get started.")).toBeVisible();
});

test("a file renamed to .pdf is rejected by the server and the error is shown", async ({
  page,
}) => {
  await signUp(page, newUser());
  await openVault(page);

  await uploadInput(page).setInputFiles({
    name: "fake.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("this is not really a pdf"),
  });

  await expect(page.getByRole("alert").filter({ hasText: /PDF/ })).toBeVisible();
  await expect(page.getByText("No documents yet. Upload a PDF to get started.")).toBeVisible();
});

test("one user never sees another user's documents", async ({ page, browser }) => {
  await signUp(page, newUser("Alice Example"));
  await openVault(page);
  await uploadInput(page).setInputFiles(pdfFile("alice-private.pdf"));
  await expect(page.getByText("alice-private.pdf")).toBeVisible();

  const bobContext = await browser.newContext();
  const bobPage = await bobContext.newPage();
  try {
    await signUp(bobPage, newUser("Bob Example"));
    await openVault(bobPage);
    await expect(bobPage.getByText("No documents yet. Upload a PDF to get started.")).toBeVisible();
    await expect(bobPage.getByText("alice-private.pdf")).toHaveCount(0);
  } finally {
    await bobContext.close();
    await deleteAllDocuments(page);
  }
});
