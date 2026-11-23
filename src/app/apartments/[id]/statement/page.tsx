import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import ApartmentStatement from "./statement-client";

export default async function ApartmentStatementPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.mustChangePassword) redirect("/change-password");
  if (session.role !== "ADMIN") redirect("/resident");
  const { id } = await params;
  const apartment = await prisma.apartment.findUnique({ where: { id }, select: { id: true, unitNumber: true, floorLabel: true, status: true } });
  if (!apartment) notFound();
  return <ApartmentStatement apartment={apartment} />;
}
