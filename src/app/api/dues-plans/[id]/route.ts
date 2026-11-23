import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";

export const runtime = "nodejs";
const schema = z.object({
  name: z.string().trim().min(2).max(120),
  chargeType: z.enum(["RECURRING", "ONE_TIME", "SPECIAL"]),
  periodKind: z.enum(["MONTHLY", "QUARTERLY", "YEARLY", "CUSTOM"]).nullable().optional(),
  amount: z.number().finite().positive().max(100000000),
  effectiveFrom: z.iso.date(),
  effectiveTo: z.iso.date().nullable().optional(),
  dueDay: z.number().int().min(1).max(31).nullable().optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional()
}).refine(v => !v.effectiveTo || v.effectiveTo >= v.effectiveFrom, { message: "Bitiş tarihi başlangıçtan önce olamaz.", path: ["effectiveTo"] })
  .refine(v => v.chargeType !== "RECURRING" || !!v.periodKind, { message: "Düzenli aidat için dönem türü seçin.", path: ["periodKind"] });

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Aidat planı bilgilerini kontrol edin.", details: parsed.error.flatten() }, { status: 400 });
  try {
    const plan = await prisma.$transaction(async tx => {
      const before = await tx.duesPlan.findUnique({ where: { id } });
      if (!before) throw new Error("NOT_FOUND");
      const updated = await tx.duesPlan.update({ where: { id }, data: {
        name: parsed.data.name, chargeType: parsed.data.chargeType,
        periodKind: parsed.data.chargeType === "RECURRING" ? parsed.data.periodKind ?? null : null,
        amount: parsed.data.amount, effectiveFrom: new Date(parsed.data.effectiveFrom + "T00:00:00.000Z"),
        effectiveTo: parsed.data.effectiveTo ? new Date(parsed.data.effectiveTo + "T00:00:00.000Z") : null,
        dueDay: parsed.data.dueDay ?? null, ...(parsed.data.status ? { status: parsed.data.status } : {})
      } });
      await tx.auditLog.create({ data: { actorUserId: auth.session!.userId, action: "DUES_PLAN_UPDATED", entityType: "DuesPlan", entityId: id, beforeData: { name: before.name, amount: before.amount.toString(), status: before.status }, afterData: { name: updated.name, chargeType: updated.chargeType, periodKind: updated.periodKind, amount: updated.amount.toString(), effectiveFrom: parsed.data.effectiveFrom, effectiveTo: parsed.data.effectiveTo ?? null, dueDay: updated.dueDay, status: updated.status } } });
      return updated;
    });
    return NextResponse.json({ plan });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") return NextResponse.json({ error: "Aidat planı bulunamadı." }, { status: 404 });
    return NextResponse.json({ error: "Aidat planı güncellenemedi." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: Context) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { id } = await context.params;
  try {
    const result = await prisma.$transaction(async tx => {
      const plan = await tx.duesPlan.findUnique({
        where: { id },
        include: {
          _count: { select: { batches: true, assessments: true } },
          assessments: { select: { id: true, _count: { select: { allocations: true } } } }
        }
      });
      if (!plan) throw new Error("NOT_FOUND");

      const protectedCount = plan.assessments.filter(item => item._count.allocations > 0).length;
      if (protectedCount > 0) {
        throw new Error("HAS_ALLOCATIONS:" + protectedCount);
      }

      const assessmentCount = plan.assessments.length;
      const batchCount = plan._count.batches;
      await tx.assessment.deleteMany({ where: { duesPlanId: id } });
      await tx.assessmentBatch.deleteMany({ where: { duesPlanId: id } });
      await tx.duesPlan.delete({ where: { id } });
      await tx.auditLog.create({ data: {
        actorUserId: auth.session!.userId,
        action: "DUES_PLAN_DELETED_WITH_UNPAID_ASSESSMENTS",
        entityType: "DuesPlan",
        entityId: id,
        beforeData: { name: plan.name, amount: plan.amount.toString(), status: plan.status, assessmentCount, batchCount },
        afterData: { deleted: true, deletedUnpaidAssessmentCount: assessmentCount, deletedBatchCount: batchCount }
      } });
      return { deletedAssessments: assessmentCount, deletedBatches: batchCount };
    }, { isolationLevel: "Serializable" });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "NOT_FOUND") return NextResponse.json({ error: "Aidat planı bulunamadı." }, { status: 404 });
    if (message.startsWith("HAS_ALLOCATIONS:")) {
      const count = Number(message.split(":")[1]) || 0;
      return NextResponse.json({ error: `Bu plana bağlı ${count} tahakkukta ödeme bağlantısı var. Ödeme geçmişini korumak için plan silinmedi. Önce bu kayıtlar ayrıca incelenmeli.` }, { status: 409 });
    }
    return NextResponse.json({ error: "Aidat planı silinemedi." }, { status: 500 });
  }
}
