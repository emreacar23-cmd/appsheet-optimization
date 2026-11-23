import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import DuesManager from "./dues-manager";

export default async function DuesPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.mustChangePassword) redirect("/change-password");
  if (session.role !== "ADMIN") redirect("/resident");
  return <DuesManager />;
}
