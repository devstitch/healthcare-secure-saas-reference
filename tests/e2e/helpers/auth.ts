import { expect, type Page } from "@playwright/test";
import * as OTPAuth from "otpauth";
import { SEED_PASSWORD, WORKFORCE_SEED_EMAILS } from "./seed-users";

/** Same origin the server is started with (playwright.config.ts → APP_ORIGIN = baseURL). */
const APP_ORIGIN = new URL(process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000").origin;

/** TOTP secrets captured during workforce MFA enrol (for step-up in H30). */
const totpSecretsByEmail = new Map<string, string>();

function totpCodeForEmail(email: string): string {
  const secret = totpSecretsByEmail.get(email);
  if (!secret) {
    throw new Error(`No cached TOTP secret for ${email} — loginAs first`);
  }
  return new OTPAuth.TOTP({
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secret),
  }).generate();
}

/**
 * One simulated client address per login (F-05). The e2e server trusts X-Forwarded-For
 * (playwright.config.ts), so each test login uses its own rate-limit bucket. TEST-NET-2 range.
 */
let clientSeq = 0;
function nextClientIp(): string {
  clientSeq += 1;
  return `198.51.100.${(clientSeq % 254) + 1}`;
}

function secretFromOtpauthUri(otpauthUri: string): string {
  const secret = new URL(otpauthUri).searchParams.get("secret");
  if (!secret) throw new Error("enroll response missing secret in otpauthUri");
  return secret;
}

function totpFromSecret(secret: string): string {
  return new OTPAuth.TOTP({
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secret),
  }).generate();
}

/**
 * FH-17: workforce sessions are MFA-incomplete after login. Enrol + verify
 * via API so subsequent page navigations pass getSessionUser().
 */
async function completeWorkforceMfa(page: Page, email: string): Promise<void> {
  const me = await page.request.get("/api/me", {
    headers: { Origin: APP_ORIGIN, "X-Forwarded-For": nextClientIp() },
  });
  if (me.ok()) return;
  const body = (await me.json().catch(() => null)) as { error?: { code?: string } } | null;
  if (me.status() !== 403 || body?.error?.code !== "MFA_REQUIRED") {
    throw new Error(`unexpected /api/me after login: ${me.status()} ${JSON.stringify(body)}`);
  }

  const enroll = await page.request.post("/api/auth/mfa/enroll", {
    headers: { Origin: APP_ORIGIN, "X-Forwarded-For": nextClientIp() },
  });
  if (!enroll.ok()) {
    throw new Error(`MFA enroll failed: ${enroll.status()} ${await enroll.text()}`);
  }
  const enrolled = (await enroll.json()) as { otpauthUri: string };
  const secret = secretFromOtpauthUri(enrolled.otpauthUri);
  totpSecretsByEmail.set(email, secret);
  const code = totpFromSecret(secret);

  const verify = await page.request.post("/api/auth/mfa/verify", {
    data: { code },
    headers: { Origin: APP_ORIGIN, "X-Forwarded-For": nextClientIp() },
  });
  if (!verify.ok()) {
    throw new Error(`MFA verify failed: ${verify.status()} ${await verify.text()}`);
  }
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
    if (WORKFORCE_SEED_EMAILS.has(email)) {
      await completeWorkforceMfa(page, email);
    }
    await page.goto("/");
    await page.waitForURL((url) => !url.pathname.startsWith("/login") && !url.pathname.startsWith("/mfa"), {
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
    if (WORKFORCE_SEED_EMAILS.has(email)) {
      await page.waitForURL(/\/mfa(?:\/|$)/, { timeout: 45_000 });
      await completeWorkforceMfa(page, email);
      await page.goto("/");
    }
    await page.waitForURL((url) => !url.pathname.startsWith("/login") && !url.pathname.startsWith("/mfa"), {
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
 * Complete step-up via UI dialog (H30 / HC-11). Requires prior loginAs for this email.
 */
export async function completeStepUpDialog(
  page: Page,
  email: string,
  password: string = SEED_PASSWORD,
): Promise<void> {
  const dialog = page.getByTestId("step-up-dialog");
  await expect(dialog).toBeVisible({ timeout: 10_000 });
  await page.getByTestId("step-up-password").fill(password);
  await page.getByTestId("step-up-code").fill(totpCodeForEmail(email));
  await page.getByTestId("step-up-submit").click();
  await expect(dialog).toHaveCount(0, { timeout: 15_000 });
}

/**
 * API step-up for the current session (when UI dialog is not needed).
 */
export async function stepUpApi(
  page: Page,
  email: string,
  password: string = SEED_PASSWORD,
): Promise<void> {
  const res = await page.request.post("/api/auth/step-up", {
    data: { password, code: totpCodeForEmail(email) },
    headers: { Origin: APP_ORIGIN, "X-Forwarded-For": nextClientIp() },
  });
  if (!res.ok()) {
    throw new Error(`step-up failed: ${res.status()} ${await res.text()}`);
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
