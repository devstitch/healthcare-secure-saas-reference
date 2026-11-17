import "server-only";

import type { Case, Prisma, Status } from "@prisma/client";
import { prisma } from "@/server/db/prisma";

export type CaseRecord = Case;

export async function findById(id: string): Promise<CaseRecord | null> {
  return prisma.case.findUnique({ where: { id } });
}

export async function findByIdWithDocs(id: string) {
  return prisma.case.findUnique({
    where: { id },
    include: { documents: true, notes: { orderBy: { createdAt: "asc" } } },
  });
}

export async function listScoped(input: {
  where: Prisma.CaseWhereInput;
  skip: number;
  take: number;
}) {
  const [items, total] = await Promise.all([
    prisma.case.findMany({
      where: input.where,
      orderBy: { createdAt: "desc" },
      skip: input.skip,
      take: input.take,
      include: { documents: true },
    }),
    prisma.case.count({ where: input.where }),
  ]);
  return { items, total };
}

export async function create(
  tx: Prisma.TransactionClient,
  data: {
    id?: string;
    ownerId: string;
    fullName: string;
    dateOfBirth: Date;
    phone: string;
    address: Prisma.InputJsonValue;
    nationalIdEnc: string;
    nationalIdLast4: string;
    reason: string;
  },
): Promise<CaseRecord> {
  return tx.case.create({ data });
}

export async function updateFields(
  tx: Prisma.TransactionClient,
  id: string,
  data: Prisma.CaseUpdateInput,
): Promise<CaseRecord> {
  return tx.case.update({ where: { id }, data });
}

export type { Status };
