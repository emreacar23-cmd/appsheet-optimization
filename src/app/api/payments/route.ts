import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";

export const runtime = "nodejs";
const schema = z.object({
  apartmentId: z.string().uuid(),
  receivedAt: z.iso.datetime({ offset: true }),
  amount: z.number().finite().positive().max(100000000),
  paymentMethod: z.enum(["CASH", "BANK_TRANSFER", "OTHER"]),
  referenceText: z.string().trim().max(160).nullable().optional(),
  description: z.string().trim().max(500).nullable().optional(),
  allocations: z.array(z.object({ assessmentId: z.string().uuid(), amount: z.number().finite().positive() })).max(100).default([])
}).refine(v => new Set(v.allocations.map(a => a.assessmentId)).size === v.allocations.length, { message: "Aynı borç birden fazla satırda seçilemez; tutarları tek satırda birleştirin.", path: ["allocations"] })
  .refine(v => Math.round(v.allocations.reduce((s,a)=>s+a.amount,0)*100) <= Math.round(v.amount*100), { message: "Mahsuplaştırılan tutar tahsilat tutarını aşamaz.", path: ["allocations"] });

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const apartmentId = request.nextUrl.searchParams.get("apartmentId");
  const payments = await prisma.payment.findMany({
    where: apartmentId ? { apartmentId } : {},
    orderBy: { receivedAt: "desc" }, take: 200,
    include: { apartment: { select: { unitNumber: true } }, allocations: { include: { assessment: { select: { periodKey: true, description: true, amount: true } } } } }
  });
  return NextResponse.json({ payments });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Tahsilat bilgilerini kontrol edin.", details: parsed.error.flatten() }, { status: 400 });
  const data = parsed.data;
  try {
    const payment = await prisma.$transaction(async tx => {
      const apartment = await tx.apartment.findUnique({ where: { id: data.apartmentId }, select: { id: true, status: true } });
      if (!apartment || apartment.status !== "ACTIVE") throw new Error("APARTMENT_UNAVAILABLE");
      const assessmentIds = data.allocations.map(a => a.assessmentId);
      if (assessmentIds.length) {
        // Lock assessment rows in a stable order. This serializes competing payments
        // attempting to consume the same remaining debt.
        await tx.$queryRaw\u0060SELECT id FROM assessments WHERE id = ANY(\u007bassessmentIds\u007d::uuid[]) ORDER BY id FOR UPDATE\u0060;
      }
      const assessments = assessmentIds.length ? await tx.assessment.findMany({
        where: { id: { in: assessmentIds }, apartmentId: data.apartmentId, status: "ACTIVE" },
        select: { id: true, amount: true, allocations: { select: { amount: true } } }
      }) : [];
      if (assessments.length !== assessmentIds.length) throw new Error("ASSESSMENT_INVALID");
      const byId = new Map(assessments.map(a => [a.id, a]));
      for (const allocation of data.allocations) {
        const assessment = byId.get(allocation.assessmentId)!;
        const alreadyAllocated = assessment.allocations.reduce((sum, row) => sum.add(row.amount), new Prisma.Decimal(0));
        const remaining = assessment.amount.sub(alreadyAllocated);
        if (new Prisma.Decimal(allocation.amount).gt(remaining)) throw new Error("ALLOCATION_EXCEEDS_ASSESSMENT");
      }
      const totalAllocated = data.allocations.reduce((s,a)=>s+a.amount,0);
      if (Math.round(totalAllocated*100)>Math.round(data.amount*100)) throw new Error("ALLOCATION_EXCEEDS_PAYMENT");
      const created = await tx.payment.create({ data: {
        apartmentId: data.apartmentId, receivedAt: new Date(data.receivedAt), amount: new Prisma.Decimal(data.amount),
        paymentMethod: data.paymentMethod, referenceText: data.referenceText || null, description: data.description || null,
        idempotencyKey: randomUUID(), createdById: auth.session!.userId
      } });
      if (data.allocations.length) await tx.paymentAllocation.createMany({ data: data.allocations.map(a=>({ paymentId: created.id, assessmentId: a.assessmentId, amount: new Prisma.Decimal(a.amount), createdById: auth.session!.userId })) });
      await tx.cashLedger.create({ data: {
        entryDate: new Date(data.receivedAt), entryType: "PAYMENT", direction: 1, amount: new Prisma.Decimal(data.amount),
        paymentId: created.id, idempotencyKey: randomUUID(), createdById: auth.session!.userId,
        description: data.description || "Tahsilat"
      } });
      await tx.auditLog.create({ data: {
        actorUserId: auth.session!.userId, action: "PAYMENT_RECORDED", entityType: "Payment", entityId: created.id,
        afterData: { apartmentId: data.apartmentId, amount: data.amount, paymentMethod: data.paymentMethod, allocatedAmount: totalAllocated, unallocatedAmount: Math.round((data.amount-totalAllocated)*100)/100 }
      } });
      return created;
    }, { isolationLevel: "Serializable" });
    return NextResponse.json({ payment }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const errors: Record<string,string> = {
      APARTMENT_UNAVAILABLE:"Aktif daire bulunamadı.",
      ASSESSMENT_INVALID:"Seçilen borçlardan biri bu daireye ait değil veya aktif değil.",
      ALLOCATION_EXCEEDS_ASSESSMENT:"Bu borcun kalan tutarı değişmiş veya mahsup tutarı kalan borcu aşıyor. Borç listesini yenileyip tekrar deneyin.",
      ALLOCATION_EXCEEDS_PAYMENT:"Mahsuplaştırma toplamı tahsilat tutarını aşıyor."
    };
    return NextResponse.json({ error: errors[message] || "Tahsilat kaydedilemedi." }, { status: message in errors ? 400 : 409 });
  }
}
