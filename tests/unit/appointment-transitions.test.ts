import { describe, expect, it } from "vitest";
import {
  allTransitionPairs,
  nextAppointmentStatus,
  roleMayPerform,
} from "@/server/policy/appointment-transitions";

describe("appointment transitions", () => {
  it("covers every allowed and denied pair", () => {
    const pairs = allTransitionPairs();
    expect(pairs.length).toBeGreaterThan(0);

    for (const p of pairs) {
      for (const role of p.roles) {
        expect(nextAppointmentStatus(p.from, p.action, role)).toBe(p.to);
      }
    }

    expect(nextAppointmentStatus("SCHEDULED", "COMPLETE", "FRONT_DESK")).toBeNull();
    expect(nextAppointmentStatus("REQUESTED", "CHECK_IN", "FRONT_DESK")).toBeNull();
    expect(nextAppointmentStatus("CHECKED_IN", "COMPLETE", "CLINICIAN")).toBe("COMPLETED");
    expect(nextAppointmentStatus("SCHEDULED", "CANCEL", "PATIENT")).toBe("CANCELLED");
    expect(nextAppointmentStatus("COMPLETED", "CANCEL", "FRONT_DESK")).toBeNull();
    // unknown action cast
    expect(
      nextAppointmentStatus("SCHEDULED", "NOPE" as "CANCEL", "FRONT_DESK"),
    ).toBeNull();
  });

  it("AC-06 split: a role that may never perform an action is told apart from a wrong state", () => {
    expect(roleMayPerform("COMPLETE", "PATIENT")).toBe(false); // → 403
    expect(roleMayPerform("COMPLETE", "CLINICIAN")).toBe(true); // wrong state → 409
    expect(roleMayPerform("CANCEL", "PATIENT")).toBe(true);
    expect(roleMayPerform("CHECK_IN", "ADMIN")).toBe(false);
    expect(roleMayPerform("NOPE" as "CANCEL", "FRONT_DESK")).toBe(false);
  });
});
