export type TeamTransitionKind = "IN_REVIEW" | "INFO_REQUESTED" | "APPROVED" | "REJECTED";

export type TeamTransitionAction = {
  to: TeamTransitionKind;
  label: string;
  reasonLabel: string;
  reasonMin: number;
};

const ACTIONS: TeamTransitionAction[] = [
  {
    to: "IN_REVIEW",
    label: "Start review",
    reasonLabel: "Optional note",
    reasonMin: 0,
  },
  {
    to: "INFO_REQUESTED",
    label: "Request info",
    reasonLabel: "Message to customer",
    reasonMin: 10,
  },
  {
    to: "APPROVED",
    label: "Approve",
    reasonLabel: "Approval reason",
    reasonMin: 10,
  },
  {
    to: "REJECTED",
    label: "Reject",
    reasonLabel: "Rejection reason",
    reasonMin: 10,
  },
];

/** Derive team status actions only from allowedActions. */
export function teamTransitionsFromAllowed(allowedActions: string[]): TeamTransitionAction[] {
  return ACTIONS.filter((a) => allowedActions.includes(`transition:${a.to}`));
}

export const CONFLICT_REFRESH_MESSAGE = "This case has changed, please refresh";
