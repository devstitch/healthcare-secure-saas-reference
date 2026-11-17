/** Customer detail actions — driven only by allowedActions (H8). */
export type CustomerDetailAction = "edit" | "upload" | "submit" | "respond";

export function customerActionsFromAllowed(allowedActions: string[]): CustomerDetailAction[] {
  const out: CustomerDetailAction[] = [];
  if (allowedActions.includes("update")) out.push("edit");
  if (allowedActions.includes("upload")) out.push("upload");
  if (allowedActions.includes("submit")) out.push("submit");
  if (allowedActions.includes("transition:IN_REVIEW")) out.push("respond");
  return out;
}
