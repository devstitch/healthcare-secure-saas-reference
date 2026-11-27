import { redirect } from "next/navigation";

export default function ClinicianCareHomePage() {
  redirect("/care/patients");
}
