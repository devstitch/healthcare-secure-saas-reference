import "server-only";

import type { SessionUser } from "@/server/http/with-api";

export type AppointmentStatus =
  | "REQUESTED"
  | "SCHEDULED"
  | "CHECKED_IN"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";

export type AppointmentAction = "SCHEDULE" | "CHECK_IN" | "COMPLETE" | "CANCEL" | "NO_SHOW";

type TransitionRule = {
  from: AppointmentStatus[];
  to: AppointmentStatus;
  roles: SessionUser["role"][];
};

const TABLE = new Map<AppointmentAction, TransitionRule>([
  [
    "SCHEDULE",
    {
      from: ["REQUESTED"],
      to: "SCHEDULED",
      roles: ["FRONT_DESK"],
    },
  ],
  [
    "CHECK_IN",
    {
      from: ["SCHEDULED"],
      to: "CHECKED_IN",
      roles: ["FRONT_DESK"],
    },
  ],
  [
    "COMPLETE",
    {
      from: ["CHECKED_IN"],
      to: "COMPLETED",
      roles: ["CLINICIAN"],
    },
  ],
  [
    "CANCEL",
    {
      from: ["REQUESTED", "SCHEDULED"],
      to: "CANCELLED",
      roles: ["FRONT_DESK", "PATIENT"],
    },
  ],
  [
    "NO_SHOW",
    {
      from: ["SCHEDULED"],
      to: "NO_SHOW",
      roles: ["FRONT_DESK"],
    },
  ],
]);

/**
 * Whether this role may ever perform the action (any state). False → 403 + ACCESS_DENIED;
 * true but the state does not allow it → 409 (same split as Week 1 canTransition, AC-06).
 */
export function roleMayPerform(action: AppointmentAction, role: SessionUser["role"]): boolean {
  return TABLE.get(action)?.roles.includes(role) ?? false;
}

export function nextAppointmentStatus(
  status: AppointmentStatus,
  action: AppointmentAction,
  role: SessionUser["role"],
): AppointmentStatus | null {
  const rule = TABLE.get(action);
  if (!rule) return null;
  if (!rule.roles.includes(role)) return null;
  if (!rule.from.includes(status)) return null;
  return rule.to;
}

export function allTransitionPairs(): Array<{
  action: AppointmentAction;
  from: AppointmentStatus;
  to: AppointmentStatus;
  roles: SessionUser["role"][];
}> {
  const out: Array<{
    action: AppointmentAction;
    from: AppointmentStatus;
    to: AppointmentStatus;
    roles: SessionUser["role"][];
  }> = [];
  for (const [action, rule] of TABLE) {
    for (const from of rule.from) {
      out.push({ action, from, to: rule.to, roles: rule.roles });
    }
  }
  return out;
}
