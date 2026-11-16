import { z } from "zod";

/**
 * ONLY place in UI/client code that may read process.env (R9 / H2).
 * Server secrets stay in src/server/config/env.ts.
 *
 * Week 1 is same-origin (/api) — NEXT_PUBLIC_API_URL is optional at runtime
 * (docs/03: none required). Build/validation helpers can require a valid URL.
 */

const apiUrlSchema = z.string().url();

const requiredPublicEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: apiUrlSchema,
});

export type PublicConfig = {
  /** Absolute API origin, or "" for same-origin relative `/api` calls. */
  apiBaseUrl: string;
};

export type LoadPublicConfigOptions = {
  /**
   * When true (H2 build-time check), NEXT_PUBLIC_API_URL must be present and a URL.
   * When false (app runtime / Week 1), missing means same-origin.
   */
  requireApiUrl?: boolean;
};

export function loadPublicConfig(
  env: Record<string, string | undefined> = process.env as Record<string, string | undefined>,
  options: LoadPublicConfigOptions = {},
): PublicConfig {
  const requireApiUrl = options.requireApiUrl === true;
  const raw = env.NEXT_PUBLIC_API_URL;

  if (!requireApiUrl) {
    if (raw === undefined || raw === "") {
      return { apiBaseUrl: "" };
    }
    const parsed = apiUrlSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error("NEXT_PUBLIC_API_URL must be a valid URL");
    }
    return { apiBaseUrl: parsed.data };
  }

  const parsed = requiredPublicEnvSchema.safeParse({ NEXT_PUBLIC_API_URL: raw });
  if (!parsed.success) {
    throw new Error("NEXT_PUBLIC_API_URL is missing or not a URL");
  }
  return { apiBaseUrl: parsed.data.NEXT_PUBLIC_API_URL };
}

/** Runtime public config — same-origin when unset (docs Week 1). */
export const publicConfig: PublicConfig = loadPublicConfig(process.env as Record<string, string | undefined>, {
  requireApiUrl: false,
});
