import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";
import { z } from "zod";

export const runtime = "nodejs";
const schema = z.object({
  receivedAt: z.iso.datetime({ offset: true }),
  amount: z.number().finite().positive().max(100000000),
  paymentMethod: z.enum(["CASH", "BANK_TRANSFER", "OTHER"]),
  referenceText: z.string().trim().max(160).nullable().optional(),
  description: z.string().trim().max(500).nullable().optional(),
  allocations: z.array(z.object({ assessmentId: z.string().uuid(), amount: z.number().finite().positive() })).max(100)
}).refine(v => new Set(v.allocations.map(a => a.assessmentId)).size === v.allocations.length, {
  message: "Aynı borç birden fazla satırda seçilemez.", path: ["allocations"]
}).refine(v => Math.round(v.allocations.reduce((s,a)=>s+a.amount,0)*100) <= Math.round(v.amount*100), {
  message: "Mahsuplaştırılan tutar tahsilat tutarını aşamaz.", path: ["allocations"]
});

type Context = { params: Promise<{ id: string }> };
export async function PATCH(request: NextRequest, context: Context) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Tahsilat bilgilerini kontrol edin.", details: parsed.error.flatten() }, { status: 400 });
  const data = parsed.data;
  try {
    const payment = await prisma.$transaction(async tx => {
      const before = await tx.payment.findUnique({ where: { id }, include: { cashEntry: true, allocations: { include: { assessment: { select: { id: true, periodKey: true, description: true, amount: true } } } } } });
      if (!before || before.status !== "POSTED" || !before.cashEntry) throw new Error("NOT_EDITABLE");
      const oldAllocations = before.allocations.map(a => ({ assessmentId: a.assessmentId, periodKey: a.assessment.periodKey, description: a.assessment.description, amount: a.amount.toString() }));
      const requestedIds = data.allocations.map(a => a.assessmentId);
      if (requestedIds.length) {
        await tx.$queryRaw`SELECT id FROM assessments WHERE id = ANY(${requestedIds}::uuid[]) ORDER BY id FOR UPDATE`;
      }
      const assessments = requestedIds.length ? await tx.assessment.findMany({
        where: { id: { in: requestedIds }, apartmentId: before.apartmentId, status: "ACTIVE" },
        select: { id: true, amount: true, allocations: { where: { paymentId: { not: id } }, select: { amount: true } } }
      }) : [];
      if (assessments.length !== requestedIds.length) throw new Error("ASSESSMENT_INVALID");
      const byId = new Map(assessments.map(a => [a.id, a]));
      for (const allocation of data.allocations) {
        const assessment = byId.get(allocation.assessmentId)!;
        const usedByOthers = assessment.allocations.reduce((sum,row)=>sum.add(row.amount),new Prisma.Decimal(0));
        if (new Prisma.Decimal(allocation.amount).gt(assessment.amount.sub(usedByOthers))) throw new Error("ALLOCATION_EXCEEDS_ASSESSMENT");
      }
      const allocatedTotal = data.allocations.reduce((s,a)=>s+a.amount,0);
      if (Math.round(allocatedTotal*100)>Math.round(data.amount*100)) throw new Error("ALLOCATION_EXCEEDS_PAYMENT");
      await tx.paymentAllocation.deleteMany({ where: { paymentId: id } });
      if (data.allocations.length) await tx.paymentAllocation.createMany({ data: data.allocations.map(a => ({ paymentId: id, assessmentId: a.assessmentId, amount: new Prisma.Decimal(a.amount), createdById: auth.session!.userId })) });
      const updated = await tx.payment.update({ where: { id }, data: {
        receivedAt: new Date(data.receivedAt), amount: new Prisma.Decimal(data.amount),
        paymentMethod: data.paymentMethod, referenceText: data.referenceText || null, description: data.description || null
      } });
      await tx.cashLedger.update({ where: { id: before.cashEntry.id }, data: {
        entryDate: new Date(data.receivedAt), amount: new Prisma.Decimal(data.amount),
        description: data.description || "Tahsilat"
      } });
      await tx.auditLog.create({ data: {
        actorUserId: auth.session!.userId, action: "PAYMENT_UPDATED", entityType: "Payment", entityId: id,
        beforeData: { receivedAt: before.receivedAt.toISOString(), amount: before.amount.toString(), paymentMethod: before.paymentMethod, referenceText: before.referenceText, description: before.description, allocations: oldAllocations },
        afterData: { receivedAt: updated.receivedAt.toISOString(), amount: updated.amount.toString(), paymentMethod: updated.paymentMethod, referenceText: updated.referenceText, description: updated.description, allocations: data.allocations }
      } });
      return updated;
    }, { isolationLevel: "Serializable" });
    return NextResponse.json({ payment });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const errors: Record<string,string> = {
      NOT_EDITABLE: "Tahsilat bulunamadı, iptal edilmiş veya kasa kaydı eksik.",
      ASSESSMENT_INVALID: "Seçilen borçlardan biri bu daireye ait değil veya aktif değil.",
      ALLOCATION_EXCEEDS_ASSESSMENT: "Mahsup tutarı borcun diğer tahsilatlardan sonra kalan tutarını aşıyor.",
      ALLOCATION_EXCEEDS_PAYMENT: "Mahsup toplamı tahsilat tutarını aşıyor."
    };
    return NextResponse.json({ error: errors[message] || "Tahsilat güncellenemedi." }, { status: message in errors ? 400 : 409 });
  }
}
