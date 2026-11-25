import "server-only";

export type MinimisedIntake = Record<string, unknown>;

let lastPayload: MinimisedIntake | null = null;

export function getLastAiPayload(): MinimisedIntake | null {
  return lastPayload;
}

export function clearLastAiPayload(): void {
  lastPayload = null;
}

export async function mockSummarise(payload: MinimisedIntake): Promise<string> {
  lastPayload = payload;
  const reason = typeof payload.reasonForVisit === "string" ? payload.reasonForVisit : "";
  const text = `Draft summary: patient reports ${reason.slice(0, 200)}. Review clinically before use.`;
  return text.replace(/[\u0000-\u001F\u007F]/g, "").slice(0, 2000);
}
