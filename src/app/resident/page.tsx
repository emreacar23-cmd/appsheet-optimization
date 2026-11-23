import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import ResidentPortal from "./resident-portal";

export default async function ResidentPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.mustChangePassword) redirect("/change-password");
  if (session.role !== "RESIDENT") redirect("/");
  return <ResidentPortal />;
}
