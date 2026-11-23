import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function periodFor(plan: { periodKind: string | null }, date: Date) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  if (plan.periodKind === "MONTHLY") return `${year}-${String(month).padStart(2, "0")}`;
  if (plan.periodKind === "QUARTERLY" && [1, 4, 7, 10].includes(month)) return `${year}-Q${Math.floor((month - 1) / 3) + 1}`;
  if (plan.periodKind === "YEARLY" && month === 1) return String(year);
  return null;
}

function dueDateFor(date: Date, dueDay: number | null) {
  if (!dueDay) return null;
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(dueDay, lastDay)));
}

export async function POST(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!secret || authorization !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Yetkisiz işlem." }, { status: 401 });
  }

  // Optional date is intended for controlled testing; normal scheduler calls omit it.
  const body = await request.json().catch(() => ({})) as { date?: string };
  const dateText = body.date ?? new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText)) {
    return NextResponse.json({ error: "Tarih YYYY-AA-GG biçiminde olmalıdır." }, { status: 400 });
  }
  const runDate = new Date(dateText + "T00:00:00.000Z");
  if (Number.isNaN(runDate.getTime()) || runDate.getUTCDate() !== 1) {
    return NextResponse.json({ error: "Otomatik hazırlık yalnızca ayın 1. günü için çalıştırılabilir." }, { status: 400 });
  }

  const plans = await prisma.duesPlan.findMany({
    where: { status: "ACTIVE", chargeType: "RECURRING", periodKind: { in: ["MONTHLY", "QUARTERLY", "YEARLY"] } }
  });
  const apartments = await prisma.apartment.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, duesExempt: true, exemptionStart: true, exemptionEnd: true }
  });

  const prepared: Array<{ planId: string; planName: string; periodKey: string; eligibleCount: number; exemptCount: number; totalAmount: string }> = [];
  const skipped: Array<{ planId: string; planName: string; reason: string }> = [];

  for (const plan of plans) {
    const periodKey = periodFor(plan, runDate);
    if (!periodKey) continue;
    if (runDate < plan.effectiveFrom || (plan.effectiveTo && runDate > plan.effectiveTo)) {
      skipped.push({ planId: plan.id, planName: plan.name, reason: "Plan bu tarihte geçerli değil." });
      continue;
    }

    const result = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${plan.id}), hashtext(${periodKey}))`;
      const existing = await tx.assessmentBatch.findFirst({
        where: { duesPlanId: plan.id, periodKey, status: { in: ["PREVIEWED", "POSTED"] } },
        select: { id: true, status: true }
      });
      if (existing) return { skipped: true as const, reason: existing.status === "POSTED" ? "Bu dönem zaten tahakkuk ettirilmiş." : "Bu dönem için onay bekleyen tahakkuk zaten var." };

      const eligible = apartments.filter(a => !(a.duesExempt && (!a.exemptionStart || a.exemptionStart <= runDate) && (!a.exemptionEnd || a.exemptionEnd >= runDate)));
      const exemptCount = apartments.length - eligible.length;
      const dueDate = dueDateFor(runDate, plan.dueDay);
      const batch = await tx.assessmentBatch.create({ data: {
        duesPlanId: plan.id,
        periodKey,
        assessmentDate: runDate,
        dueDate,
        status: "PREVIEWED",
        eligibleCount: eligible.length,
        exemptCount,
        totalAmount: plan.amount.mul(eligible.length),
        createdById: plan.createdById
      } });
      await tx.auditLog.create({ data: {
        actorUserId: null,
        action: "ASSESSMENT_BATCH_AUTO_PREPARED",
        entityType: "AssessmentBatch",
        entityId: batch.id,
        afterData: { duesPlanId: plan.id, planName: plan.name, periodKey, eligibleCount: eligible.length, exemptCount, totalAmount: batch.totalAmount.toString(), approvalRequired: true }
      } });
      return { skipped: false as const, eligibleCount: eligible.length, exemptCount, totalAmount: batch.totalAmount.toString() };
    }, { isolationLevel: "Serializable" });

    if (result.skipped) skipped.push({ planId: plan.id, planName: plan.name, reason: result.reason });
    else prepared.push({ planId: plan.id, planName: plan.name, periodKey, eligibleCount: result.eligibleCount, exemptCount: result.exemptCount, totalAmount: result.totalAmount });
  }

  return NextResponse.json({ ok: true, runDate: dateText, prepared, skipped, message: "Hazırlanan tahakkuklar yönetici onayı bekler; bu işlem dairelere borç yazmaz." });
}
