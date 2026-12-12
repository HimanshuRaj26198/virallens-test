import { expect, test } from "@playwright/test";
import { newUser, PASSWORD, signUp } from "./helpers";

test("landing page shows the hero with sign up and log in options", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Ask your documents anything",
  );

  await page.getByRole("link", { name: "Get started free" }).click();
  await expect(page).toHaveURL(/\/signup$/);

  await page.goto("/");
  await page.getByRole("link", { name: "I already have an account" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("sign up, see the app, log out, log back in", async ({ page }) => {
  const user = newUser();
  await signUp(page, user);
  await expect(
    page.getByRole("heading", { name: /what would you like to know/, level: 1 }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);

  // The session is gone: protected pages redirect back to login.
  await page.goto("/chat");
  await expect(page).toHaveURL(/\/login\?next=%2Fchat$/);

  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect(
    page.getByRole("heading", { name: /what would you like to know/, level: 1 }),
  ).toBeVisible();
});

test("shows validation errors before submitting", async ({ page }) => {
  await page.goto("/signup");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Name is required.")).toBeVisible();
  await expect(page.getByText("Email is required.")).toBeVisible();

  await page.getByLabel("Work email").fill("not-an-email");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByLabel("Full name")).toHaveAttribute("aria-invalid", "true");
});

test("a wrong password shows a clear error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(newUser().email);
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Log in" }).click();
  // Filtered by text: Next.js also renders an (empty) route-announcer alert.
  await expect(
    page.getByRole("alert").filter({ hasText: "Incorrect email or password." }),
  ).toBeVisible();
});

test("signing up twice with the same email is refused", async ({ page, browser }) => {
  const user = newUser();
  await signUp(page, user);

  const otherPage = await (await browser.newContext()).newPage();
  await otherPage.goto("/signup");
  await otherPage.getByLabel("Full name").fill("Someone Else");
  await otherPage.getByLabel("Work email").fill(user.email);
  await otherPage.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await otherPage.getByRole("button", { name: "Create account" }).click();
  await expect(
    otherPage.getByRole("alert").filter({ hasText: "An account with this email already exists." }),
  ).toBeVisible();
});

test("a revoked session cookie is caught and sends the user to login", async ({ page }) => {
  await signUp(page, newUser());
  await page
    .context()
    .addCookies([{ name: "dl_session", value: "tampered.token.value", url: page.url() }]);
  await page.reload();
  await expect(page).toHaveURL(/\/login\?next=%2Fchat$/);
});

test("the password can be shown and hidden", async ({ page }) => {
  await page.goto("/login");
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("secret-value");
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
});
