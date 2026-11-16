import { describe, expect, it } from "vitest";
import { loadPublicConfig } from "@/client/config";

describe("H2-T1 config throws when NEXT_PUBLIC_API_URL is missing or not a URL", () => {
  it("H2-T1 config throws at build when NEXT_PUBLIC_API_URL is missing or not a URL", () => {
    expect(() => loadPublicConfig({}, { requireApiUrl: true })).toThrow(
      /NEXT_PUBLIC_API_URL is missing or not a URL/,
    );
    expect(() =>
      loadPublicConfig({ NEXT_PUBLIC_API_URL: "not-a-url" }, { requireApiUrl: true }),
    ).toThrow(/NEXT_PUBLIC_API_URL is missing or not a URL/);
    expect(() => loadPublicConfig({ NEXT_PUBLIC_API_URL: "not-a-url" })).toThrow(
      /NEXT_PUBLIC_API_URL must be a valid URL/,
    );

    expect(
      loadPublicConfig(
        { NEXT_PUBLIC_API_URL: "http://localhost:3000" },
        { requireApiUrl: true },
      ).apiBaseUrl,
    ).toBe("http://localhost:3000");

    // Week 1 same-origin: unset is allowed at runtime.
    expect(loadPublicConfig({}, { requireApiUrl: false }).apiBaseUrl).toBe("");
  });
});
