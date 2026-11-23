import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";

export const runtime = "nodejs";
const schema = z.object({ duesPlanId: z.string().uuid(), periodKey: z.string().trim().min(1).max(40), assessmentDate: z.iso.date(), dueDate: z.iso.date().nullable().optional() });

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dağıtım bilgilerini kontrol edin.", details: parsed.error.flatten() }, { status: 400 });
  const assessmentDate = new Date(parsed.data.assessmentDate + "T00:00:00.000Z");
  const dueDate = parsed.data.dueDate ? new Date(parsed.data.dueDate + "T00:00:00.000Z") : null;
  if (dueDate && dueDate < assessmentDate) return NextResponse.json({ error: "Son ödeme tarihi tahakkuk tarihinden önce olamaz." }, { status: 400 });
  try {
    const batch = await prisma.$transaction(async tx => {
      const plan = await tx.duesPlan.findUnique({ where: { id: parsed.data.duesPlanId } });
      if (!plan || plan.status !== "ACTIVE") throw new Error("PLAN_UNAVAILABLE");
      if (assessmentDate < plan.effectiveFrom || (plan.effectiveTo && assessmentDate > plan.effectiveTo)) throw new Error("PLAN_OUTSIDE_EFFECTIVE_RANGE");
      if (plan.periodKind === "MONTHLY" && !/^\\d{4}-(0[1-9]|1[0-2])$/.test(parsed.data.periodKey)) throw new Error("INVALID_PERIOD_KEY");
      if (plan.periodKind === "QUARTERLY" && !/^\\d{4}-Q[1-4]$/.test(parsed.data.periodKey)) throw new Error("INVALID_PERIOD_KEY");
      if (plan.periodKind === "YEARLY" && !/^\\d{4}$/.test(parsed.data.periodKey)) throw new Error("INVALID_PERIOD_KEY");
      const apartments = await tx.apartment.findMany({ where: { status: "ACTIVE" }, select: { id: true, duesExempt: true, exemptionStart: true, exemptionEnd: true } });
      const eligible = apartments.filter(a => !(a.duesExempt && (!a.exemptionStart || a.exemptionStart <= assessmentDate) && (!a.exemptionEnd || a.exemptionEnd >= assessmentDate)));
      const exemptCount = apartments.length - eligible.length;
      const previous = await tx.assessmentBatch.findFirst({ where: { duesPlanId: plan.id, periodKey: parsed.data.periodKey, status: "PREVIEWED" } });
      if (previous) await tx.assessmentBatch.update({ where: { id: previous.id }, data: { status: "CANCELLED" } });
      const created = await tx.assessmentBatch.create({ data: {
        duesPlanId: plan.id, periodKey: parsed.data.periodKey, assessmentDate, dueDate,
        status: "PREVIEWED", eligibleCount: eligible.length, exemptCount,
        totalAmount: plan.amount.mul(eligible.length), createdById: auth.session!.userId
      } });
      await tx.auditLog.create({ data: { actorUserId: auth.session!.userId, action: "ASSESSMENT_BATCH_PREVIEWED", entityType: "AssessmentBatch", entityId: created.id, afterData: { duesPlanId: plan.id, periodKey: parsed.data.periodKey, eligibleCount: eligible.length, exemptCount, totalAmount: created.totalAmount.toString() } } });
      return { batch: created, plan: { id: plan.id, name: plan.name, amount: plan.amount.toString() }, apartments: eligible.map(a => a.id) };
    });
    return NextResponse.json({ preview: { id: batch.batch.id, status: batch.batch.status, plan: batch.plan, periodKey: batch.batch.periodKey, assessmentDate: parsed.data.assessmentDate, dueDate: parsed.data.dueDate ?? null, eligibleCount: batch.batch.eligibleCount, exemptCount: batch.batch.exemptCount, totalAmount: batch.batch.totalAmount.toString() } }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "PLAN_UNAVAILABLE") return NextResponse.json({ error: "Aktif aidat planı bulunamadı." }, { status: 404 });
    if (message === "PLAN_OUTSIDE_EFFECTIVE_RANGE") return NextResponse.json({ error: "Tahakkuk tarihi planın geçerlilik aralığı dışında." }, { status: 400 });
    if (message === "INVALID_PERIOD_KEY") return NextResponse.json({ error: "Dönem anahtarı seçilen dönem türüne uygun değil. Aylık: YYYY-AA, üç aylık: YYYY-Q1…Q4, yıllık: YYYY." }, { status: 400 });
    return NextResponse.json({ error: "Dağıtım önizlemesi oluşturulamadı. Aynı dönem için onaylanmış bir dağıtım olabilir." }, { status: 409 });
  }
}
