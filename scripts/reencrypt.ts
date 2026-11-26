/**
 * Field-encryption key rotation helper (J17).
 * Dry-run by default: reports how many ciphertext rows would change, writes nothing.
 *
 *   npx tsx --conditions=react-server scripts/reencrypt.ts
 *   npx tsx --conditions=react-server scripts/reencrypt.ts --apply
 */
import { PrismaClient } from "@prisma/client";
import { planReencrypt, reencrypt } from "../src/server/crypto/field-crypto";

async function main() {
  const apply = process.argv.includes("--apply");
  const prisma = new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_MIGRATOR_URL ?? process.env.DATABASE_URL } },
  });

  try {
    const rows: Array<{ table: string; id: string; field: string; ciphertext: string }> = [];

    const cases = await prisma.case.findMany({ select: { id: true, nationalIdEnc: true } });
    for (const c of cases) {
      rows.push({ table: "Case", id: c.id, field: "nationalIdEnc", ciphertext: c.nationalIdEnc });
    }

    const patients = await prisma.patient.findMany({
      select: { id: true, insuranceMemberIdEnc: true, emergencyContactEnc: true },
    });
    for (const p of patients) {
      if (p.insuranceMemberIdEnc) {
        rows.push({
          table: "Patient",
          id: p.id,
          field: "insuranceMemberIdEnc",
          ciphertext: p.insuranceMemberIdEnc,
        });
      }
      if (p.emergencyContactEnc) {
        rows.push({
          table: "Patient",
          id: p.id,
          field: "emergencyContactEnc",
          ciphertext: p.emergencyContactEnc,
        });
      }
    }

    const intakes = await prisma.intakeForm.findMany({ select: { id: true, clinicalEnc: true } });
    for (const i of intakes) {
      rows.push({ table: "IntakeForm", id: i.id, field: "clinicalEnc", ciphertext: i.clinicalEnc });
    }

    const notes = await prisma.clinicalNote.findMany({ select: { id: true, bodyEnc: true } });
    for (const n of notes) {
      rows.push({ table: "ClinicalNote", id: n.id, field: "bodyEnc", ciphertext: n.bodyEnc });
    }

    const summaries = await prisma.aiSummary.findMany({ select: { id: true, summaryEnc: true } });
    for (const s of summaries) {
      rows.push({ table: "AiSummary", id: s.id, field: "summaryEnc", ciphertext: s.summaryEnc });
    }

    if (!apply) {
      const plan = planReencrypt(rows, { dryRun: true });
      console.log(
        JSON.stringify(
          { dryRun: true, scanned: rows.length, wouldChange: plan.wouldChange, rows: plan.rows },
          null,
          2,
        ),
      );
      return;
    }

    let changed = 0;
    for (const row of rows) {
      const version = row.ciphertext.split(":")[0] ?? "";
      const current = process.env.FIELD_ENCRYPTION_KEY_VERSION ?? "v1";
      if (version === current) continue;
      const next = reencrypt(row.ciphertext, row.id);
      if (row.table === "Case" && row.field === "nationalIdEnc") {
        await prisma.case.update({ where: { id: row.id }, data: { nationalIdEnc: next } });
      } else if (row.table === "Patient" && row.field === "insuranceMemberIdEnc") {
        await prisma.patient.update({ where: { id: row.id }, data: { insuranceMemberIdEnc: next } });
      } else if (row.table === "Patient" && row.field === "emergencyContactEnc") {
        await prisma.patient.update({ where: { id: row.id }, data: { emergencyContactEnc: next } });
      } else if (row.table === "IntakeForm") {
        await prisma.intakeForm.update({ where: { id: row.id }, data: { clinicalEnc: next } });
      } else if (row.table === "ClinicalNote") {
        await prisma.clinicalNote.update({ where: { id: row.id }, data: { bodyEnc: next } });
      } else if (row.table === "AiSummary") {
        await prisma.aiSummary.update({ where: { id: row.id }, data: { summaryEnc: next } });
      }
      changed += 1;
    }
    console.log(JSON.stringify({ dryRun: false, scanned: rows.length, changed }, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : "reencrypt failed");
  process.exit(1);
});
