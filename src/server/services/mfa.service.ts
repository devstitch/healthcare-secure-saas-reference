import "server-only";

import { randomBytes } from "node:crypto";
import * as OTPAuth from "otpauth";
import { write } from "@/server/audit/audit";
import { hashOpaqueSecret, verifyPassword } from "@/server/auth/password";
import { isWorkforceRole } from "@/server/auth/session";
import { getEnv } from "@/server/config/env";
import { decrypt, encrypt } from "@/server/crypto/field-crypto";
import { prisma } from "@/server/db/prisma";
import {
  NotFoundError,
  UnauthenticatedError,
  ValidationFailedError,
} from "@/server/http/errors";
import type { SessionUser } from "@/server/http/with-api";
import { recordMfaFailure } from "@/server/http/rate-limit";

type ReqMeta = { requestId: string; ip?: string | null };

function issuer(): string {
  return getEnv().MFA_ISSUER;
}

function makeTotp(secretBase32: string): OTPAuth.TOTP {
  return new OTPAuth.TOTP({
    issuer: issuer(),
    label: "SecureFlow",
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });
}

function mintRecoveryCodes(): string[] {
  // 16 bytes → 32 hex chars (long enough for Argon2; not a login password).
  return Array.from({ length: 10 }, () => randomBytes(16).toString("hex"));
}

/** Enrol MFA for the signed-in user. Returns otpauth URI + recovery codes once. */
export async function enrollMfa(
  user: SessionUser,
): Promise<{ otpauthUri: string; recoveryCodes: string[] }> {
  const secret = new OTPAuth.Secret({ size: 20 });
  const secretBase32 = secret.base32;
  const recoveryCodes = mintRecoveryCodes();
  const recoveryCodeHashes = await Promise.all(recoveryCodes.map((c) => hashOpaqueSecret(c)));
  const secretEnc = encrypt(secretBase32, user.id);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      mfaSecretEnc: secretEnc,
      mfaEnabledAt: null,
      recoveryCodeHashes,
    },
  });

  const totp = makeTotp(secretBase32);
  totp.label = user.email;
  return { otpauthUri: totp.toString(), recoveryCodes };
}

/** Confirm the first TOTP and enable MFA. */
export async function verifyMfaEnrollment(
  user: SessionUser,
  code: string,
  meta: ReqMeta,
): Promise<void> {
  const row = await prisma.user.findUnique({ where: { id: user.id } });
  if (!row?.mfaSecretEnc) {
    throw new ValidationFailedError([{ path: "code", issue: "mfa_not_enrolled" }]);
  }
  const secretBase32 = decrypt(row.mfaSecretEnc, user.id);
  const delta = makeTotp(secretBase32).validate({ token: code, window: 1 });
  if (delta === null) {
    await prisma.$transaction(async (tx) => {
      await write(tx, {
        actorId: user.id,
        actorRole: user.role,
        action: "MFA_CHALLENGE_FAILED",
        resourceType: "user",
        resourceId: user.id,
        outcome: "DENY",
        reason: "enroll_verify",
        ip: meta.ip,
        requestId: meta.requestId,
      });
    });
    recordMfaFailure(user.id);
    throw new UnauthenticatedError("Invalid MFA code");
  }

  await prisma.$transaction(async (tx) => {
    const now = new Date();
    await tx.user.update({
      where: { id: user.id },
      data: { mfaEnabledAt: now },
    });
    // FH-13: a valid code here proves possession of the factor, so this session is MFA-complete.
    // Without this the user had to sign in again right after enrolling.
    if (user.sessionId) {
      await tx.session.update({ where: { id: user.sessionId }, data: { mfaCompletedAt: now } });
    }
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "MFA_ENROLLED",
      resourceType: "user",
      resourceId: user.id,
      outcome: "ALLOW",
      ip: meta.ip,
      requestId: meta.requestId,
    });
  });
}

/**
 * Local/demo only: mark the current session MFA-complete without a TOTP.
 * Returns NotFound in production so the escape hatch is not available there.
 * Out of product scope (ADR-009 / HC-10) — for local UI walkthroughs only.
 */
export async function skipMfaLocal(user: SessionUser): Promise<void> {
  if (getEnv().NODE_ENV === "production") {
    throw new NotFoundError();
  }
  if (!user.sessionId) throw new UnauthenticatedError();
  await prisma.session.update({
    where: { id: user.sessionId },
    data: { mfaCompletedAt: new Date() },
  });
}

/**
 * Complete login MFA (TOTP or one-time recovery code).
 * Marks the current session MFA-complete.
 */
export async function challengeMfa(
  user: SessionUser,
  code: string,
  meta: ReqMeta,
): Promise<void> {
  if (!user.sessionId) throw new UnauthenticatedError();
  const row = await prisma.user.findUnique({ where: { id: user.id } });
  if (!row?.mfaSecretEnc || !row.mfaEnabledAt) {
    // Workforce without enrolment still cannot pass until enrolled+verified.
    if (isWorkforceRole(user.role)) {
      await prisma.$transaction(async (tx) => {
        await write(tx, {
          actorId: user.id,
          actorRole: user.role,
          action: "MFA_CHALLENGE_FAILED",
          resourceType: "user",
          resourceId: user.id,
          outcome: "DENY",
          reason: "not_enrolled",
          ip: meta.ip,
          requestId: meta.requestId,
        });
      });
      recordMfaFailure(user.id);
      throw new UnauthenticatedError("Invalid MFA code");
    }
    // Patient optional MFA: allow completing with empty enrolment by marking done.
    await prisma.session.update({
      where: { id: user.sessionId },
      data: { mfaCompletedAt: new Date() },
    });
    return;
  }

  const secretBase32 = decrypt(row.mfaSecretEnc, user.id);
  const totpOk = makeTotp(secretBase32).validate({ token: code, window: 1 }) !== null;

  let recoveryOk = false;
  let remainingHashes = row.recoveryCodeHashes;
  if (!totpOk) {
    for (const [i, hash] of row.recoveryCodeHashes.entries()) {
      if (await verifyPassword(hash, code)) {
        recoveryOk = true;
        remainingHashes = row.recoveryCodeHashes.filter((_, idx) => idx !== i);
        break;
      }
    }
  }

  if (!totpOk && !recoveryOk) {
    await prisma.$transaction(async (tx) => {
      await write(tx, {
        actorId: user.id,
        actorRole: user.role,
        action: "MFA_CHALLENGE_FAILED",
        resourceType: "user",
        resourceId: user.id,
        outcome: "DENY",
        reason: "invalid_code",
        ip: meta.ip,
        requestId: meta.requestId,
      });
    });
    recordMfaFailure(user.id);
    throw new UnauthenticatedError("Invalid MFA code");
  }

  await prisma.$transaction(async (tx) => {
    if (recoveryOk) {
      await tx.user.update({
        where: { id: user.id },
        data: { recoveryCodeHashes: remainingHashes },
      });
    }
    await tx.session.update({
      where: { id: user.sessionId },
      data: { mfaCompletedAt: new Date() },
    });
  });
}

/** Step-up: password + TOTP within 5 minutes window for sensitive admin actions. */
export async function stepUp(
  user: SessionUser,
  input: { password: string; code: string },
  meta: ReqMeta,
): Promise<void> {
  if (!user.sessionId) throw new UnauthenticatedError();
  const row = await prisma.user.findUnique({ where: { id: user.id } });
  if (!row) throw new NotFoundError();
  const passwordOk = await verifyPassword(row.passwordHash, input.password);
  if (!passwordOk || !row.mfaSecretEnc || !row.mfaEnabledAt) {
    recordMfaFailure(user.id);
    throw new UnauthenticatedError("Invalid credentials");
  }
  const secretBase32 = decrypt(row.mfaSecretEnc, user.id);
  if (makeTotp(secretBase32).validate({ token: input.code, window: 1 }) === null) {
    recordMfaFailure(user.id);
    throw new UnauthenticatedError("Invalid MFA code");
  }
  await prisma.$transaction(async (tx) => {
    await tx.session.update({
      where: { id: user.sessionId },
      data: { stepUpAt: new Date() },
    });
    await write(tx, {
      actorId: user.id,
      actorRole: user.role,
      action: "STEP_UP_SUCCESS",
      resourceType: "user",
      resourceId: user.id,
      outcome: "ALLOW",
      ip: meta.ip,
      requestId: meta.requestId,
    });
  });
}

/** Admin MFA reset (step-up required by the route). */
export async function resetMfa(
  actor: SessionUser,
  targetUserId: string,
  meta: ReqMeta,
): Promise<void> {
  if (actor.id === targetUserId) {
    throw new ValidationFailedError([{ path: "id", issue: "cannot_reset_self" }]);
  }
  const target = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!target) throw new NotFoundError();
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: targetUserId },
      data: { mfaSecretEnc: null, mfaEnabledAt: null, recoveryCodeHashes: [] },
    });
    await tx.session.updateMany({
      where: { userId: targetUserId },
      data: { mfaCompletedAt: null, stepUpAt: null },
    });
    await write(tx, {
      actorId: actor.id,
      actorRole: actor.role,
      action: "MFA_RESET",
      resourceType: "user",
      resourceId: targetUserId,
      outcome: "ALLOW",
      ip: meta.ip,
      requestId: meta.requestId,
    });
  });
}
