import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";

export const PASSWORD = "correct-horse-battery";

export type TestUser = { name: string; email: string; password: string };

export function newUser(name = "Ada Lovelace"): TestUser {
  return { name, email: `e2e-${randomUUID()}@example.test`, password: PASSWORD };
}

export async function signUp(page: Page, user: TestUser) {
  await page.goto("/signup");
  await page.getByLabel("Full name").fill(user.name);
  await page.getByLabel("Work email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/chat$/);
}

// The vault (upload + document list) is a panel opened from the header.
export async function openVault(page: Page) {
  await page
    .getByRole("button", { name: /^Open vault/ })
    .first()
    .click();
  const vault = page.getByRole("dialog", { name: "Your vault" });
  await expect(vault).toBeVisible();
  return vault;
}

// A minimal valid PDF: enough for the backend's signature check.
export function pdfFile(name: string) {
  const body = "%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n";
  return { name, mimeType: "application/pdf", buffer: Buffer.from(body) };
}
