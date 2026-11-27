import { describe, expect, it } from "vitest";
import { navItemsForRole, workspaceLabelForRole } from "@/components/layout/nav-items";

function hrefLabel(items: ReturnType<typeof navItemsForRole>) {
  return items.map(({ href, label }) => ({ href, label }));
}

describe("H16 navigation", () => {
  it("H16-T1 navigation items per role match the spec (5 snapshots)", () => {
    expect(navItemsForRole("PATIENT").map((i) => i.label)).toMatchSnapshot("patient-nav");
    expect(navItemsForRole("FRONT_DESK").map((i) => i.label)).toMatchSnapshot("frontdesk-nav");
    expect(navItemsForRole("CLINICIAN").map((i) => i.label)).toMatchSnapshot("clinician-nav");
    expect(navItemsForRole("ADMIN").map((i) => i.label)).toMatchSnapshot("admin-nav");
    expect(navItemsForRole("PRIVACY_OFFICER").map((i) => i.label)).toMatchSnapshot("privacy-nav");

    expect(hrefLabel(navItemsForRole("PATIENT"))).toEqual([
      { href: "/portal", label: "My care" },
      { href: "/portal/profile", label: "Profile" },
      { href: "/portal/appointments", label: "Appointments" },
      { href: "/portal/documents", label: "Documents" },
      { href: "/portal/access-report", label: "Access report" },
    ]);
    expect(hrefLabel(navItemsForRole("FRONT_DESK"))).toEqual([
      { href: "/desk", label: "Front desk" },
      { href: "/desk/patients", label: "Patients" },
      { href: "/desk/schedule", label: "Schedule" },
    ]);
    expect(hrefLabel(navItemsForRole("CLINICIAN"))).toEqual([
      { href: "/care/patients", label: "My patients" },
      { href: "/care/emergency-access", label: "Emergency access" },
    ]);
    expect(hrefLabel(navItemsForRole("ADMIN"))).toEqual([
      { href: "/admin/users", label: "Users" },
      { href: "/admin/care-team", label: "Care team" },
      { href: "/admin/audit", label: "Security events" },
    ]);
    expect(hrefLabel(navItemsForRole("PRIVACY_OFFICER"))).toEqual([
      { href: "/privacy", label: "Privacy" },
      { href: "/privacy/audit", label: "Audit explorer" },
      { href: "/privacy/emergency-access", label: "Emergency review" },
    ]);

    expect(workspaceLabelForRole("PATIENT")).toBe("My care");
    expect(workspaceLabelForRole("FRONT_DESK")).toBe("Front desk");
    expect(workspaceLabelForRole("CLINICIAN")).toBe("My patients");
    expect(workspaceLabelForRole("ADMIN")).toBe("Administration");
    expect(workspaceLabelForRole("PRIVACY_OFFICER")).toBe("Privacy");
  });
});
