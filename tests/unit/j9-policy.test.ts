import { describe, expect, it } from "vitest";

import {
  ACTIONS,
  ROLES,
  STATUSES,
  TRANSITIONS,
  allowedActionsFor,
  can,
  canTransition,
  revealModeFor,
  type Action,
  type PolicyCase,
  type PolicyCtx,
  type PolicyUser,
  type Role,
  type Status,
  type TransitionDecision,
} from "@/server/policy";

// ---------------------------------------------------------------- fixtures
type ActorKey = "customerOwner" | "customerOther" | "teamAssignee" | "teamOther" | "admin" | "adminBG";

const ids = {
  owner: "00000000-0000-4000-8000-000000000001",
  otherCustomer: "00000000-0000-4000-8000-000000000002",
  assignee: "00000000-0000-4000-8000-000000000003",
  otherTeam: "00000000-0000-4000-8000-000000000004",
  admin: "00000000-0000-4000-8000-000000000005",
  case: "00000000-0000-4000-8000-0000000000c1",
};

const actors: Record<ActorKey, { user: PolicyUser; ctx: PolicyCtx }> = {
  customerOwner: { user: { id: ids.owner, role: "PATIENT" }, ctx: { activeBreakGlass: false } },
  customerOther: { user: { id: ids.otherCustomer, role: "PATIENT" }, ctx: { activeBreakGlass: false } },
  teamAssignee: { user: { id: ids.assignee, role: "CLINICIAN" }, ctx: { activeBreakGlass: false } },
  teamOther: { user: { id: ids.otherTeam, role: "CLINICIAN" }, ctx: { activeBreakGlass: false } },
  admin: { user: { id: ids.admin, role: "ADMIN" }, ctx: { activeBreakGlass: false } },
  adminBG: { user: { id: ids.admin, role: "ADMIN" }, ctx: { activeBreakGlass: true } },
};
const actorKeys = Object.keys(actors) as ActorKey[];

const caseIn = (status: Status, assignedToId: string | null = ids.assignee): PolicyCase => ({
  id: ids.case,
  ownerId: ids.owner,
  assignedToId,
  status,
});

type Rule = boolean | readonly Status[]; // true/false for every status, or only these statuses
const only = (...s: Status[]): readonly Status[] => s;

// Independent, hand-written expectation of docs/06 §3/§4 (NOT derived from the implementation).
const MATRIX: Record<Action, Record<ActorKey, Rule>> = {
  "case:list": { customerOwner: true, customerOther: true, teamAssignee: true, teamOther: true, admin: true, adminBG: true },
  "case:create": { customerOwner: true, customerOther: true, teamAssignee: false, teamOther: false, admin: false, adminBG: false },
  // FH-01: admin no longer reads retired Week 1 case PII.
  "case:read": { customerOwner: true, customerOther: false, teamAssignee: true, teamOther: false, admin: false, adminBG: false },
  "case:update": {
    customerOwner: only("DRAFT", "INFO_REQUESTED"),
    customerOther: false, teamAssignee: false, teamOther: false, admin: false, adminBG: false,
  },
  "document:upload": {
    customerOwner: only("DRAFT", "INFO_REQUESTED"),
    customerOther: false, teamAssignee: false, teamOther: false, admin: false, adminBG: false,
  },
  "case:submit": {
    customerOwner: only("DRAFT"),
    customerOther: false, teamAssignee: false, teamOther: false, admin: false, adminBG: false,
  },
  "case:transition": {
    customerOwner: only("DRAFT", "INFO_REQUESTED"),
    customerOther: false,
    teamAssignee: only("SUBMITTED", "IN_REVIEW"),
    teamOther: false,
    admin: only("APPROVED", "REJECTED", "CLOSED"),
    adminBG: only("APPROVED", "REJECTED", "CLOSED"),
  },
  "case:reveal": { customerOwner: false, customerOther: false, teamAssignee: true, teamOther: false, admin: false, adminBG: false },
  "case:note": { customerOwner: false, customerOther: false, teamAssignee: true, teamOther: false, admin: false, adminBG: false },
  "document:download": { customerOwner: true, customerOther: false, teamAssignee: true, teamOther: false, admin: false, adminBG: false },
  // Retired with the Week 1 assign endpoint (docs/10 §2).
  "case:assign": { customerOwner: false, customerOther: false, teamAssignee: false, teamOther: false, admin: false, adminBG: false },
  "case:close": { customerOwner: false, customerOther: false, teamAssignee: false, teamOther: false, admin: false, adminBG: false },
  "user:manage": { customerOwner: false, customerOther: false, teamAssignee: false, teamOther: false, admin: true, adminBG: true },
  "audit:read": { customerOwner: false, customerOther: false, teamAssignee: false, teamOther: false, admin: true, adminBG: true },
  // ADR-007: admin break-glass is retired; can() always denies.
  "breakglass:start": { customerOwner: false, customerOther: false, teamAssignee: false, teamOther: false, admin: false, adminBG: false },
};

const expected = (rule: Rule, status: Status) => (typeof rule === "boolean" ? rule : rule.includes(status));

// ---------------------------------------------------------------- J9-T1 / T2 / T3 / T4
describe("J9 can()", () => {
  const rows = ACTIONS.flatMap((action) =>
    actorKeys.flatMap((actor) =>
      STATUSES.map((status) => ({ action, actor, status, want: expected(MATRIX[action][actor], status) })),
    ),
  );

  it.each(rows)("J9-T1 matrix: $action / $actor / $status → $want", ({ action, actor, status, want }) => {
    const { user, ctx } = actors[actor];
    expect(can(user, action, caseIn(status), ctx)).toBe(want);
  });

  it("J9-T1 matrix covers every action in the catalogue", () => {
    expect(Object.keys(MATRIX).sort()).toEqual([...ACTIONS].sort());
  });

  it("J9-T1 unassigned case is not readable/revealable/downloadable by any team member", () => {
    const c = caseIn("SUBMITTED", null);
    for (const k of ["teamAssignee", "teamOther"] as const) {
      expect(can(actors[k].user, "case:read", c)).toBe(false);
      expect(can(actors[k].user, "case:reveal", c)).toBe(false);
      expect(can(actors[k].user, "document:download", c)).toBe(false);
    }
  });

  it("J9-T1 case-scoped actions are denied when no case is supplied", () => {
    const scoped: Action[] = [
      "case:read", "case:update", "document:upload", "case:submit",
      "case:transition", "case:reveal", "case:note", "document:download",
    ];
    for (const a of actorKeys) {
      for (const action of scoped) expect(can(actors[a].user, action, undefined, actors[a].ctx)).toBe(false);
    }
  });

  it("J9-T2 unknown action → false for every role and status", () => {
    for (const a of actorKeys) {
      for (const status of STATUSES) {
        expect(can(actors[a].user, "case:delete" as unknown as Action, caseIn(status), actors[a].ctx)).toBe(false);
        expect(can(actors[a].user, "" as unknown as Action)).toBe(false);
        expect(can(actors[a].user, "audit:write" as unknown as Action, undefined, { activeBreakGlass: true })).toBe(false);
      }
    }
  });

  it("J9-T3 customer update/upload only in DRAFT and INFO_REQUESTED", () => {
    const { user } = actors.customerOwner;
    for (const status of STATUSES) {
      const ok = status === "DRAFT" || status === "INFO_REQUESTED";
      expect(can(user, "case:update", caseIn(status))).toBe(ok);
      expect(can(user, "document:upload", caseIn(status))).toBe(ok);
    }
    // never on someone else's case, even in an editable status
    const other = actors.customerOther.user;
    expect(can(other, "case:update", caseIn("DRAFT"))).toBe(false);
    expect(can(other, "document:upload", caseIn("INFO_REQUESTED"))).toBe(false);
  });

  it("J9-T4 admin never gains document:download or reveal (break-glass retired)", () => {
    const admin = actors.admin.user;
    for (const status of STATUSES) {
      const c = caseIn(status);
      expect(can(admin, "document:download", c)).toBe(false);
      expect(can(admin, "document:download", c, { activeBreakGlass: true })).toBe(false);
      expect(can(admin, "case:reveal", c, { activeBreakGlass: true })).toBe(false);
      expect(can(admin, "breakglass:start", c, { activeBreakGlass: true })).toBe(false);
    }
  });

  it("J9-T4 break-glass context never helps any role", () => {
    const ctx = { activeBreakGlass: true };
    for (const k of ["customerOther", "teamOther", "admin", "adminBG"] as const) {
      expect(can(actors[k].user, "document:download", caseIn("DRAFT"), ctx)).toBe(false);
      expect(can(actors[k].user, "case:reveal", caseIn("DRAFT"), ctx)).toBe(false);
    }
  });
});

// ---------------------------------------------------------------- transitions
// Hand-written from docs/10 §4 — deliberately not imported from the implementation.
const ALLOWED: ReadonlyArray<readonly [Status, Status, ActorKey]> = [
  ["DRAFT", "SUBMITTED", "customerOwner"],
  ["SUBMITTED", "IN_REVIEW", "teamAssignee"],
  ["IN_REVIEW", "INFO_REQUESTED", "teamAssignee"],
  ["INFO_REQUESTED", "IN_REVIEW", "customerOwner"],
  ["IN_REVIEW", "APPROVED", "teamAssignee"],
  ["IN_REVIEW", "REJECTED", "teamAssignee"],
  ["APPROVED", "CLOSED", "admin"],
  ["REJECTED", "CLOSED", "admin"],
  ["CLOSED", "IN_REVIEW", "admin"],
];

// Roles that may ever move a case INTO a status (union over docs/10 §4).
const TARGET_ROLES: Record<Status, readonly Role[]> = {
  DRAFT: [],
  SUBMITTED: ["PATIENT"],
  IN_REVIEW: ["CLINICIAN", "PATIENT", "ADMIN"],
  INFO_REQUESTED: ["CLINICIAN"],
  APPROVED: ["CLINICIAN"],
  REJECTED: ["CLINICIAN"],
  CLOSED: ["ADMIN"],
};

const isAllowedPair = (from: Status, to: Status) => ALLOWED.some(([f, t]) => f === from && t === to);

describe("J9 transitions", () => {
  it("J9-T5 table equals docs/10 §4 exactly", () => {
    expect(TRANSITIONS).toHaveLength(ALLOWED.length);
    for (const [from, to, actor] of ALLOWED) {
      expect(TRANSITIONS.some((t) => t.from === from && t.to === to && t.role === actors[actor].user.role)).toBe(true);
    }
  });

  it.each(ALLOWED.map(([from, to, actor]) => ({ from, to, actor })))(
    "J9-T5 $from → $to → ALLOWED for $actor only",
    ({ from, to, actor }) => {
      const c = caseIn(from);
      for (const k of actorKeys) {
        const want: TransitionDecision = k === actor || (actor === "admin" && k === "adminBG") ? "ALLOWED" : "ROLE_FORBIDDEN";
        expect(canTransition(actors[k].user, c, to)).toBe(want);
      }
    },
  );

  it("J9-T5 owner/assignee scoping: right role but wrong person → ROLE_FORBIDDEN", () => {
    expect(canTransition(actors.customerOther.user, caseIn("DRAFT"), "SUBMITTED")).toBe("ROLE_FORBIDDEN");
    expect(canTransition(actors.teamOther.user, caseIn("IN_REVIEW"), "APPROVED")).toBe("ROLE_FORBIDDEN");
    expect(canTransition(actors.teamAssignee.user, caseIn("SUBMITTED", null), "IN_REVIEW")).toBe("ROLE_FORBIDDEN");
  });

  const otherPairs = STATUSES.flatMap((from) =>
    STATUSES.filter((to) => !isAllowedPair(from, to)).map((to) => ({ from, to })),
  );

  it("J9-T6 sanity: 7×7 = 9 allowed + 40 other pairs", () => {
    expect(otherPairs).toHaveLength(STATUSES.length * STATUSES.length - ALLOWED.length);
  });

  it.each(otherPairs)("J9-T6 $from → $to is never ALLOWED (INVALID_STATE or ROLE_FORBIDDEN)", ({ from, to }) => {
    const c = caseIn(from);
    for (const k of actorKeys) {
      const { user } = actors[k];
      const want: TransitionDecision = TARGET_ROLES[to].includes(user.role) ? "INVALID_STATE" : "ROLE_FORBIDDEN";
      expect(canTransition(user, c, to)).toBe(want);
    }
  });

  it("J9-T6 wrong role → ROLE_FORBIDDEN; right role, wrong status → INVALID_STATE", () => {
    expect(canTransition(actors.customerOwner.user, caseIn("IN_REVIEW"), "APPROVED")).toBe("ROLE_FORBIDDEN");
    expect(canTransition(actors.teamAssignee.user, caseIn("DRAFT"), "APPROVED")).toBe("INVALID_STATE");
    expect(canTransition(actors.admin.user, caseIn("DRAFT"), "CLOSED")).toBe("INVALID_STATE");
    expect(canTransition(actors.customerOwner.user, caseIn("CLOSED"), "DRAFT")).toBe("ROLE_FORBIDDEN");
  });

  it("J9-T6 no transition leaves or re-enters DRAFT, and self-transitions are invalid", () => {
    for (const to of STATUSES) {
      for (const k of actorKeys) {
        expect(canTransition(actors[k].user, caseIn(to), to)).not.toBe("ALLOWED");
        expect(canTransition(actors[k].user, caseIn("SUBMITTED"), "DRAFT")).not.toBe("ALLOWED");
      }
    }
  });

  it("J9-T6 unknown target status is never allowed", () => {
    for (const k of actorKeys) {
      expect(canTransition(actors[k].user, caseIn("IN_REVIEW"), "ARCHIVED" as unknown as Status)).toBe("ROLE_FORBIDDEN");
    }
  });
});

// ---------------------------------------------------------------- allowedActionsFor
describe("J9 allowedActionsFor", () => {
  const combos = actorKeys.flatMap((actor) => STATUSES.map((status) => ({ actor, status })));

  it.each(combos)("J9-T7 consistent with can(): $actor / $status", ({ actor, status }) => {
    const { user, ctx } = actors[actor];
    const c = caseIn(status);
    const got = allowedActionsFor(user, c, ctx);

    // each simple action present ⇔ can() says so
    const simple: Array<[string, Action]> = [
      ["update", "case:update"],
      ["upload", "document:upload"],
      ["submit", "case:submit"],
      ["reveal", "case:reveal"],
      ["download", "document:download"],
      ["assign", "case:assign"],
    ];
    for (const [name, action] of simple) {
      expect(got.includes(name as never)).toBe(can(user, action, c, ctx));
    }
    // close ⇔ can(case:close) and the CLOSED transition is available in this state
    expect(got.includes("close")).toBe(can(user, "case:close", c, ctx) && canTransition(user, c, "CLOSED") === "ALLOWED");

    // transition:X present ⇔ canTransition ALLOWED (submit/close are surfaced under their own names)
    for (const to of STATUSES) {
      const allowed = canTransition(user, c, to) === "ALLOWED";
      if (to === "SUBMITTED") expect(got.includes("submit")).toBe(allowed);
      else if (to === "CLOSED") expect(got.includes("close")).toBe(allowed && can(user, "case:close", c, ctx));
      else expect(got.includes(`transition:${to}`)).toBe(allowed);
    }
    // case:transition ⇔ at least one transition is available
    expect(can(user, "case:transition", c, ctx)).toBe(STATUSES.some((to) => canTransition(user, c, to) === "ALLOWED"));
    // no duplicates
    expect(new Set(got).size).toBe(got.length);
  });

  it("J9-T7 spot checks from docs/10 §3", () => {
    expect(allowedActionsFor(actors.teamAssignee.user, caseIn("IN_REVIEW"), actors.teamAssignee.ctx)).toEqual([
      "reveal", "download", "transition:INFO_REQUESTED", "transition:APPROVED", "transition:REJECTED",
    ]);
    expect(allowedActionsFor(actors.customerOwner.user, caseIn("DRAFT"), actors.customerOwner.ctx)).toEqual([
      "update", "upload", "submit", "download",
    ]);
    // FH-01: admin has no Week 1 case actions (assign/close retired; no case:read).
    expect(allowedActionsFor(actors.admin.user, caseIn("APPROVED"), actors.admin.ctx)).toEqual([]);
    expect(allowedActionsFor(actors.adminBG.user, caseIn("CLOSED"), actors.adminBG.ctx)).toEqual([
      "transition:IN_REVIEW",
    ]);
    expect(allowedActionsFor(actors.customerOther.user, caseIn("DRAFT"))).toEqual([]);
  });

  it("J9-T7 ctx is optional and defaults to no break-glass", () => {
    expect(allowedActionsFor(actors.admin.user, caseIn("IN_REVIEW"))).toEqual([]);
  });
});

describe("J9-T9 revealModeFor (docs/06 reveal matrix; M-08: decided by policy, not the service)", () => {
  const c = () => caseIn("IN_REVIEW");
  it("assignee gets FULL for every field; admin never does (break-glass retired)", () => {
    for (const field of ["nationalId", "phone", "address"] as const) {
      expect(revealModeFor(actors.teamAssignee.user, c(), field, actors.teamAssignee.ctx)).toBe("FULL");
      expect(revealModeFor(actors.adminBG.user, c(), field, actors.adminBG.ctx)).toBe("DENY");
    }
  });
  it("owner gets LAST4 for nationalId only; other fields DENY", () => {
    expect(revealModeFor(actors.customerOwner.user, c(), "nationalId", actors.customerOwner.ctx)).toBe("LAST4");
    expect(revealModeFor(actors.customerOwner.user, c(), "phone")).toBe("DENY");
    expect(revealModeFor(actors.customerOwner.user, c(), "address")).toBe("DENY");
  });
  it("admin, other patient and unassigned clinician are DENY", () => {
    for (const key of ["admin", "adminBG", "customerOther", "teamOther"] as const) {
      expect(revealModeFor(actors[key].user, c(), "nationalId", actors[key].ctx)).toBe("DENY");
    }
  });
});

it("J9 role/status/action catalogues are complete", () => {
  expect(ROLES).toEqual(["PATIENT", "FRONT_DESK", "CLINICIAN", "ADMIN", "PRIVACY_OFFICER"]);
  expect(STATUSES).toHaveLength(7);
  expect(ACTIONS).toHaveLength(15);
});
