import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { id } = await context.params;
  const apartment = await prisma.apartment.findUnique({ where: { id }, select: { id: true, unitNumber: true, floorLabel: true, status: true } });
  if (!apartment) return NextResponse.json({ error: "Daire bulunamadı." }, { status: 404 });

  const [assessments, payments] = await Promise.all([
    prisma.assessment.findMany({ where: { apartmentId: id, status: "ACTIVE" }, orderBy: [{ assessmentDate: "asc" }, { createdAt: "asc" }], include: { allocations: { where: { payment: { status: "POSTED" } }, select: { amount: true } } } }),
    prisma.payment.findMany({ where: { apartmentId: id }, orderBy: { receivedAt: "desc" }, include: { allocations: { include: { assessment: { select: { periodKey: true, description: true } } } } } })
  ]);
  const assessmentRows = assessments.map(row => {
    const paid = row.allocations.reduce((sum, item) => sum.add(item.amount), new Prisma.Decimal(0));
    return { id: row.id, periodKey: row.periodKey, description: row.description, assessmentDate: row.assessmentDate.toISOString(), dueDate: row.dueDate?.toISOString() ?? null, amount: row.amount.toString(), paid: paid.toString(), remaining: Prisma.Decimal.max(row.amount.sub(paid), 0).toString() };
  });
  const paymentRows = payments.map(row => {
    const allocated = row.allocations.reduce((sum, item) => sum.add(item.amount), new Prisma.Decimal(0));
    return { id: row.id, receivedAt: row.receivedAt.toISOString(), amount: row.amount.toString(), method: row.paymentMethod, status: row.status, referenceText: row.referenceText, allocated: allocated.toString(), advance: row.status === "POSTED" ? Prisma.Decimal.max(row.amount.sub(allocated), 0).toString() : "0", allocations: row.allocations.map(item => ({ amount: item.amount.toString(), periodKey: item.assessment.periodKey, description: item.assessment.description })) };
  });
  const sum = (values: string[]) => values.reduce((total, value) => total.add(value), new Prisma.Decimal(0)).toString();
  return NextResponse.json({
    apartment, assessments: assessmentRows, payments: paymentRows,
    summary: {
      assessed: sum(assessmentRows.map(row => row.amount)),
      collected: sum(paymentRows.filter(row => row.status === "POSTED").map(row => row.amount)),
      outstanding: sum(assessmentRows.map(row => row.remaining)),
      advance: sum(paymentRows.filter(row => row.status === "POSTED").map(row => row.advance))
    }
  });
}
