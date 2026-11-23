import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import ApartmentManager from "./apartment-manager";

export default async function ApartmentsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.mustChangePassword) redirect("/change-password");
  if (session.role !== "ADMIN") redirect("/resident");
  return <ApartmentManager />;
}
