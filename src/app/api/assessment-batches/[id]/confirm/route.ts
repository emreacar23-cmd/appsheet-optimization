import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";

export const runtime = "nodejs";
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { id } = await context.params;
  try {
    const result = await prisma.$transaction(async tx => {
      const batch = await tx.assessmentBatch.findUnique({ where: { id }, include: { duesPlan: true } });
      if (!batch || batch.status !== "PREVIEWED") throw new Error("PREVIEW_UNAVAILABLE");
      if (batch.duesPlan.status !== "ACTIVE" || batch.assessmentDate < batch.duesPlan.effectiveFrom || (batch.duesPlan.effectiveTo && batch.assessmentDate > batch.duesPlan.effectiveTo)) throw new Error("PLAN_CHANGED");
      const apartments = await tx.apartment.findMany({ where: { status: "ACTIVE" }, select: { id: true, unitNumber: true, duesExempt: true, exemptionStart: true, exemptionEnd: true } });
      const eligible = apartments.filter(a => !(a.duesExempt && (!a.exemptionStart || a.exemptionStart <= batch.assessmentDate) && (!a.exemptionEnd || a.exemptionEnd >= batch.assessmentDate)));
      const exemptCount = apartments.length - eligible.length;
      const expectedTotal = batch.duesPlan.amount.mul(eligible.length);
      if (eligible.length !== batch.eligibleCount || exemptCount !== batch.exemptCount || !expectedTotal.equals(batch.totalAmount)) throw new Error("PREVIEW_STALE");
      const existing = await tx.assessment.count({ where: { duesPlanId: batch.duesPlanId, periodKey: batch.periodKey, status: "ACTIVE" } });
      if (existing > 0) throw new Error("ALREADY_POSTED");
      await tx.assessment.createMany({ data: eligible.map(apartment => ({
        apartmentId: apartment.id, duesPlanId: batch.duesPlanId, batchId: batch.id,
        periodKey: batch.periodKey, description: batch.duesPlan.name,
        assessmentDate: batch.assessmentDate, dueDate: batch.dueDate,
        amount: batch.duesPlan.amount, status: "ACTIVE", createdById: auth.session!.userId
      })) });
      const posted = await tx.assessmentBatch.update({ where: { id }, data: { status: "POSTED", confirmedAt: new Date() } });
      await tx.auditLog.create({ data: { actorUserId: auth.session!.userId, action: "ASSESSMENT_BATCH_POSTED", entityType: "AssessmentBatch", entityId: id, beforeData: { status: "PREVIEWED" }, afterData: { status: "POSTED", eligibleCount: eligible.length, exemptCount, totalAmount: expectedTotal.toString() } } });
      return { batch: posted, createdCount: eligible.length };
    }, { isolationLevel: "Serializable" });
    return NextResponse.json({ ok: true, createdCount: result.createdCount, batchId: result.batch.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const messages: Record<string, string> = {
      PREVIEW_UNAVAILABLE: "Önizleme bulunamadı veya daha önce kullanılmış.",
      PLAN_CHANGED: "Aidat planı değişti veya artık geçerli değil.",
      PREVIEW_STALE: "Daire veya muafiyet bilgileri önizlemeden sonra değişmiş. Yeniden önizleme oluşturun.",
      ALREADY_POSTED: "Bu plan ve dönem için aktif tahakkuklar zaten mevcut."
    };
    return NextResponse.json({ error: messages[message] || "Dağıtım onaylanamadı." }, { status: message in messages ? 409 : 500 });
  }
}
