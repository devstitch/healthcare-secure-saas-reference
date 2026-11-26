import "server-only";

import { createHash } from "node:crypto";
import { RateLimitedError } from "./errors";

/**
 * In-memory rate limit store.
 * Multi-instance deployments need a shared store (e.g. Redis) behind RateLimitStore.
 */
export interface RateLimitStore {
  /** Returns count after incrementing; window starts on first hit. */
  hit(key: string, windowMs: number): { count: number; resetAt: number };
  reset(): void;
}

type WindowEntry = { count: number; resetAt: number };

export class MemoryRateLimitStore implements RateLimitStore {
  private readonly windows = new Map<string, WindowEntry>();

  hit(key: string, windowMs: number): { count: number; resetAt: number } {
    const now = Date.now();
    const existing = this.windows.get(key);
    if (!existing || existing.resetAt <= now) {
      const entry = { count: 1, resetAt: now + windowMs };
      this.windows.set(key, entry);
      return entry;
    }
    existing.count += 1;
    return existing;
  }

  reset(): void {
    this.windows.clear();
  }
}

export type RateLimitName =
  | "login"
  | "register"
  | "reveal"
  | "downloadUrl"
  | "default"
  | "mfaChallenge"
  | "aiSummary";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

let store: RateLimitStore = new MemoryRateLimitStore();

/** Test hook: replace or reset the store. */
export function setRateLimitStore(next: RateLimitStore): void {
  store = next;
}

export function resetRateLimits(): void {
  store.reset();
}

export function getRateLimitStore(): RateLimitStore {
  return store;
}

/** Hash email for limiter keys — never log the raw email. */
export function hashEmailKey(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

function enforce(key: string, limit: number, windowMs: number): void {
  const { count, resetAt } = store.hit(key, windowMs);
  if (count > limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
    throw new RateLimitedError(retryAfterSeconds);
  }
}

/**
 * Login: 5/min per IP+email AND 20/hour per IP.
 */
export function checkLoginRateLimit(ip: string, email: string): void {
  const emailKey = email ? hashEmailKey(email) : "missing";
  enforce(`login:ip-email:${ip}:${emailKey}`, 5, MINUTE);
  enforce(`login:ip:${ip}`, 20, HOUR);
}

/** Register: 5/hour per IP. */
export function checkRegisterRateLimit(ip: string): void {
  enforce(`register:ip:${ip}`, 5, HOUR);
}

/** Reveal: 10/hour per user. */
export function checkRevealRateLimit(userId: string): void {
  enforce(`reveal:user:${userId}`, 10, HOUR);
}

/** Download URL: 30/min per user. */
export function checkDownloadUrlRateLimit(userId: string): void {
  enforce(`downloadUrl:user:${userId}`, 30, MINUTE);
}

/** Default authenticated routes: 300/min per user. */
export function checkDefaultRateLimit(userId: string): void {
  enforce(`default:user:${userId}`, 300, MINUTE);
}

/** MFA challenge / verify / step-up / enroll: 5 attempts / 10 min per user (6th → 429). */
export function checkMfaChallengeRateLimit(userId: string): void {
  enforce(`mfaChallenge:user:${userId}`, 5, 10 * MINUTE);
}

/** Vendor AI summarise: 10 / hour per user (cost abuse bound). */
export function checkAiSummaryRateLimit(userId: string): void {
  enforce(`aiSummary:user:${userId}`, 10, HOUR);
}

export function applyNamedRateLimit(
  name: RateLimitName,
  ctx: { ip: string; email?: string; userId?: string },
): void {
  switch (name) {
    case "login":
      checkLoginRateLimit(ctx.ip, ctx.email ?? "");
      return;
    case "register":
      checkRegisterRateLimit(ctx.ip);
      return;
    case "reveal":
      if (!ctx.userId) throw new RateLimitedError(60);
      checkRevealRateLimit(ctx.userId);
      return;
    case "downloadUrl":
      if (!ctx.userId) throw new RateLimitedError(60);
      checkDownloadUrlRateLimit(ctx.userId);
      return;
    case "default":
      if (!ctx.userId) throw new RateLimitedError(60);
      checkDefaultRateLimit(ctx.userId);
      return;
    case "mfaChallenge":
      if (!ctx.userId) throw new RateLimitedError(60);
      checkMfaChallengeRateLimit(ctx.userId);
      return;
    case "aiSummary":
      if (!ctx.userId) throw new RateLimitedError(60);
      checkAiSummaryRateLimit(ctx.userId);
      return;
    default: {
      const _exhaustive: never = name;
      void _exhaustive;
    }
  }
}

export function isRateLimitName(value: string): value is RateLimitName {
  return [
    "login",
    "register",
    "reveal",
    "downloadUrl",
    "default",
    "mfaChallenge",
    "aiSummary",
  ].includes(value);
}
