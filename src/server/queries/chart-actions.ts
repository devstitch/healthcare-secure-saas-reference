import "server-only";

import type { SessionUser } from "@/server/http/with-api";
import { allowedActionsForPatient } from "@/server/policy/healthcare";
import { loadPatientAccess } from "@/server/policy/healthcare-context";

/**
 * Chart UI allowedActions (H26). `ai:summarise` / `ai:review` are omitted when the
 * vendor kill-switch / BAA gate is off so the button stays hidden (HC-17).
 */
export async function getChartAllowedActions(
  user: SessionUser,
  patientId: string,
): Promise<string[]> {
  const access = await loadPatientAccess(user, patientId);
  if (!access) return [];
  const actions = allowedActionsForPatient(user, access);
  if (!access.vendorAiAllowed) {
    return actions.filter((a) => a !== "ai:summarise" && a !== "ai:review");
  }
  return actions;
}
