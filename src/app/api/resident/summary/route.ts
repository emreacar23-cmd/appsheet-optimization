import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  if (session.mustChangePassword) return NextResponse.json({ error: "Önce parolanızı değiştirmelisiniz." }, { status: 403 });
  if (session.role !== "RESIDENT") return NextResponse.json({ error: "Bu işlem için yetkiniz yok." }, { status: 403 });

  const account = await prisma.residentAccount.findUnique({
    where: { userId: session.userId },
    select: { apartment: { select: { id: true, unitNumber: true, floorLabel: true, status: true } } }
  });
  if (!account) return NextResponse.json({ error: "Daire hesabı bulunamadı." }, { status: 404 });

  const apartment = account.apartment;
  const [assessments, payments] = await Promise.all([
    prisma.assessment.findMany({
      where: { apartmentId: apartment.id, status: "ACTIVE" },
      orderBy: [{ assessmentDate: "asc" }, { createdAt: "asc" }],
      include: { allocations: { where: { payment: { status: "POSTED" } }, select: { amount: true, paymentId: true } } }
    }),
    prisma.payment.findMany({
      where: { apartmentId: apartment.id, status: "POSTED" },
      orderBy: { receivedAt: "desc" },
      take: 100,
      include: { allocations: { include: { assessment: { select: { periodKey: true, description: true } } } } }
    })
  ]);

  const debtRows = assessments.map(item => {
    const paid = item.allocations.reduce((sum, row) => sum.add(row.amount), new Prisma.Decimal(0));
    return {
      id: item.id, periodKey: item.periodKey, description: item.description,
      assessmentDate: item.assessmentDate.toISOString().slice(0, 10),
      dueDate: item.dueDate?.toISOString().slice(0, 10) ?? null,
      amount: item.amount.toString(), paid: paid.toString(),
      remaining: Prisma.Decimal.max(item.amount.sub(paid), 0).toString()
    };
  });
  const paymentRows = payments.map(payment => {
    const allocated = payment.allocations.reduce((sum, row) => sum.add(row.amount), new Prisma.Decimal(0));
    return {
      id: payment.id, receivedAt: payment.receivedAt.toISOString(),
      amount: payment.amount.toString(), method: payment.paymentMethod,
      referenceText: payment.referenceText, description: payment.description,
      allocated: allocated.toString(), advance: Prisma.Decimal.max(payment.amount.sub(allocated), 0).toString(),
      allocations: payment.allocations.map(row => ({
        amount: row.amount.toString(), periodKey: row.assessment.periodKey,
        description: row.assessment.description
      }))
    };
  });
  const totalAssessed = debtRows.reduce((sum, row) => sum.add(row.amount), new Prisma.Decimal(0));
  const totalPaid = debtRows.reduce((sum, row) => sum.add(row.paid), new Prisma.Decimal(0));
  const totalDue = debtRows.reduce((sum, row) => sum.add(row.remaining), new Prisma.Decimal(0));
  const totalAdvance = paymentRows.reduce((sum, row) => sum.add(row.advance), new Prisma.Decimal(0));

  return NextResponse.json({
    apartment, summary: {
      totalAssessed: totalAssessed.toString(), totalPaid: totalPaid.toString(),
      outstanding: totalDue.toString(), advance: totalAdvance.toString()
    },
    assessments: debtRows, payments: paymentRows
  });
}
