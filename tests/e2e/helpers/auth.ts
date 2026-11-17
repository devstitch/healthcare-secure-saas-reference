import { expect, type Page } from "@playwright/test";
import { SEED_PASSWORD } from "./seed-users";

export async function loginAs(
  page: Page,
  email: string,
  password: string = SEED_PASSWORD,
): Promise<void> {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  try {
    await page.waitForURL((url) => !url.pathname.startsWith("/login"), {
      timeout: 45_000,
    });
  } catch {
    const alertText = await page
      .locator('[role="alert"]')
      .filter({ hasText: /.+/ })
      .first()
      .textContent()
      .catch(() => null);
    throw new Error(
      `Login did not leave /login for ${email}${alertText ? `: ${alertText}` : ""}`,
    );
  }
}

export async function logout(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
}
