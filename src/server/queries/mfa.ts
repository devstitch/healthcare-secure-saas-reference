import "server-only";

import { prisma } from "@/server/db/prisma";

/** Whether the user has finished TOTP enrolment (mfaEnabledAt set). */
export async function getMfaEnrollmentStatus(userId: string): Promise<{ enrolled: boolean }> {
  const row = await prisma.user.findUnique({
    where: { id: userId },
    select: { mfaEnabledAt: true },
  });
  return { enrolled: Boolean(row?.mfaEnabledAt) };
}
