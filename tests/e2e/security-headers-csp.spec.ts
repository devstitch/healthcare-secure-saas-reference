import { expect, test } from "@playwright/test";

test("H14-T3 Playwright: response headers include the CSP and frame-ancestors 'none'", async ({
  page,
}) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  const headers = response?.headers() ?? {};
  const csp = headers["content-security-policy"] ?? "";
  expect(csp).toMatch(/default-src\s+'self'/);
  expect(csp).toMatch(/frame-ancestors\s+'none'/);
  expect(csp).toMatch(/object-src\s+'none'/);
  expect(csp).toMatch(/base-uri\s+'self'/);
  expect(csp).toMatch(/script-src\s+'self'/);
  expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("no-referrer");
});
