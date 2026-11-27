import { z } from "zod";
import { DEFAULT_LOGIN_WARNING } from "@/shared/config/login-banner";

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
  /** Login authorised-use banner (H16). */
  loginWarning: string;
};

export type LoadPublicConfigOptions = {
  /**
   * When true (H2 build-time check), NEXT_PUBLIC_API_URL must be present and a URL.
   * When false (app runtime / Week 1), missing means same-origin.
   */
  requireApiUrl?: boolean;
};

export function loadPublicConfig(
  env: Record<string, string | undefined>,
  options: LoadPublicConfigOptions = {},
): PublicConfig {
  const requireApiUrl = options.requireApiUrl === true;
  const raw = env.NEXT_PUBLIC_API_URL;

  const loginWarning = env.NEXT_PUBLIC_LOGIN_WARNING?.trim() || DEFAULT_LOGIN_WARNING;

  if (!requireApiUrl) {
    if (raw === undefined || raw === "") {
      return { apiBaseUrl: "", loginWarning };
    }
    const parsed = apiUrlSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error("NEXT_PUBLIC_API_URL must be a valid URL");
    }
    return { apiBaseUrl: parsed.data, loginWarning };
  }

  const parsed = requiredPublicEnvSchema.safeParse({ NEXT_PUBLIC_API_URL: raw });
  if (!parsed.success) {
    throw new Error("NEXT_PUBLIC_API_URL is missing or not a URL");
  }
  return { apiBaseUrl: parsed.data.NEXT_PUBLIC_API_URL, loginWarning };
}

/**
 * Runtime public config — same-origin when unset (docs Week 1).
 * Next.js only inlines *literal* `process.env.NEXT_PUBLIC_*` reads into the client bundle; passing
 * the whole `process.env` object yields `{}` in the browser (frontend review F-08). Read it literally.
 * Optional: leave unset for same-origin `/api` (the Week-1 default, see .env.example).
 */
export const publicConfig: PublicConfig = loadPublicConfig(
  {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_LOGIN_WARNING: process.env.NEXT_PUBLIC_LOGIN_WARNING,
  },
  { requireApiUrl: false },
);

/** H16 login banner — configurable via NEXT_PUBLIC_LOGIN_WARNING. */
export function loginWarningBanner(): string {
  return publicConfig.loginWarning;
}
