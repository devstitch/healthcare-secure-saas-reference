-- J21+: INTAKE_UPDATED audit action; alerts + deletion records for J27/J29

ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'INTAKE_UPDATED';

CREATE TABLE IF NOT EXISTS "AlertEvent" (
  "id" TEXT NOT NULL,
  "rule" TEXT NOT NULL,
  "actorId" TEXT,
  "detail" TEXT NOT NULL,
  "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AlertEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AlertEvent_at_idx" ON "AlertEvent"("at");
CREATE INDEX IF NOT EXISTS "AlertEvent_rule_idx" ON "AlertEvent"("rule");

CREATE TABLE IF NOT EXISTS "DeletionRecord" (
  "id" TEXT NOT NULL,
  "batchId" TEXT NOT NULL,
  "patientId" TEXT NOT NULL,
  "counts" JSONB NOT NULL,
  "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DeletionRecord_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "DeletionRecord_batchId_idx" ON "DeletionRecord"("batchId");
