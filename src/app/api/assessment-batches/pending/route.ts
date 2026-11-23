import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const batches = await prisma.assessmentBatch.findMany({
    where: { status: "PREVIEWED" },
    include: { duesPlan: { select: { id: true, name: true, amount: true } } },
    orderBy: [{ assessmentDate: "asc" }, { createdAt: "asc" }]
  });
  return NextResponse.json({ batches: batches.map(batch => ({
    id: batch.id,
    status: batch.status,
    plan: { id: batch.duesPlan.id, name: batch.duesPlan.name, amount: batch.duesPlan.amount.toString() },
    periodKey: batch.periodKey,
    assessmentDate: batch.assessmentDate.toISOString().slice(0, 10),
    dueDate: batch.dueDate?.toISOString().slice(0, 10) ?? null,
    eligibleCount: batch.eligibleCount,
    exemptCount: batch.exemptCount,
    totalAmount: batch.totalAmount.toString(),
    createdAt: batch.createdAt.toISOString()
  })) });
}
