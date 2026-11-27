import type { Metadata } from "next";
import { AdminCareTeamPanel } from "@/components/admin/AdminCareTeamPanel";
import { HEALTHCARE_PAGE_TITLES } from "@/lib/page-title";
import { getSessionUser } from "@/server/auth/get-session-user";
import { listUsersForAdmin } from "@/server/queries";

export const metadata: Metadata = {
  title: HEALTHCARE_PAGE_TITLES.adminCareTeam,
};

export default async function AdminCareTeamPage() {
  const user = await getSessionUser();
  const users = await listUsersForAdmin(user, { requestId: "page" });
  const clinicians = users.filter((u) => u.role === "CLINICIAN" && u.isActive);

  return (
    <main>
      <AdminCareTeamPanel initialClinicians={clinicians} />
    </main>
  );
}
