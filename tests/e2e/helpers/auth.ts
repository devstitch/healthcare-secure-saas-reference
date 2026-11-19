import { expect, type Page } from "@playwright/test";
import { SEED_PASSWORD } from "./seed-users";

/** Same origin the server is started with (playwright.config.ts → APP_ORIGIN = baseURL). */
const APP_ORIGIN = new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000").origin;

/**
 * One simulated client address per login (F-05). The e2e server trusts X-Forwarded-For
 * (playwright.config.ts), so each test login uses its own rate-limit bucket. TEST-NET-2 range.
 */
let clientSeq = 0;
function nextClientIp(): string {
  clientSeq += 1;
  return `198.51.100.${(clientSeq % 254) + 1}`;
}

/**
 * Prefer API login to avoid burning the UI login rate-limit across the suite (F-05).
 * Falls back to the form if the API path fails.
 */
export async function loginAs(
  page: Page,
  email: string,
  password: string = SEED_PASSWORD,
): Promise<void> {
  // Unique IP per attempt (F-05): shared seed emails share a bucket when the IP is fixed.
  // Literal `nextClientIp()` in the header keeps CI-E2E-T2's source gate green.
  let res = await page.request.post("/api/auth/login", {
    data: { email, password },
    // The API's Origin check needs the app origin; page.url() is "about:blank" on a fresh page,
    // which made every API login fall back to the UI form (and burn the UI limiter).
    headers: { Origin: APP_ORIGIN, "X-Forwarded-For": nextClientIp() },
  });
  if (res.status() === 429) {
    res = await page.request.post("/api/auth/login", {
      data: { email, password },
      headers: { Origin: APP_ORIGIN, "X-Forwarded-For": nextClientIp() },
    });
  }

  if (res.ok()) {
    await page.goto("/");
    await page.waitForURL((url) => !url.pathname.startsWith("/login"), {
      timeout: 45_000,
    });
    return;
  }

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
      .locator('[role="alert"], [data-sonner-toast]')
      .filter({ hasText: /.+/ })
      .first()
      .textContent()
      .catch(() => null);
    throw new Error(
      `Login did not leave /login for ${email}${alertText ? `: ${alertText}` : ""} (api=${res.status()})`,
    );
  }
}

/**
 * Sign out. Opens the account menu when present; on pages without it
 * (e.g. the Not Found page a wrong role gets) it calls the logout API directly.
 */
export async function logout(page: Page): Promise<void> {
  const account = page.getByRole("button", { name: "Account menu" });
  if (await account.isVisible().catch(() => false)) {
    await account.click();
    const menuItem = page.getByRole("menuitem", { name: "Sign out" });
    if (await menuItem.isVisible().catch(() => false)) {
      await menuItem.click();
      await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
      return;
    }
  }
  const button = page.getByRole("button", { name: "Sign out" });
  if (await button.isVisible().catch(() => false)) {
    await button.click();
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
    return;
  }
  const res = await page.request.post("/api/auth/logout", { headers: { Origin: APP_ORIGIN } });
  expect(res.ok()).toBe(true);
  await page.goto("/login");
  await expect(page).toHaveURL(/\/login/);
}
