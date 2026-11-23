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
  dueDay: z.number().int().min(1).max(31).nullable().optional()
}).refine(v => !v.effectiveTo || v.effectiveTo >= v.effectiveFrom, { message: "Bitiş tarihi başlangıçtan önce olamaz.", path: ["effectiveTo"] })
  .refine(v => v.chargeType !== "RECURRING" || !!v.periodKind, { message: "Düzenli aidat için dönem türü seçin.", path: ["periodKind"] });

export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const plans = await prisma.duesPlan.findMany({ orderBy: [{ status: "asc" }, { effectiveFrom: "desc" }] });
  return NextResponse.json({ plans });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Aidat planı bilgilerini kontrol edin.", details: parsed.error.flatten() }, { status: 400 });
  try {
    const plan = await prisma.$transaction(async tx => {
      const created = await tx.duesPlan.create({ data: {
        name: parsed.data.name, chargeType: parsed.data.chargeType,
        periodKind: parsed.data.chargeType === "RECURRING" ? parsed.data.periodKind ?? null : null,
        amount: parsed.data.amount, effectiveFrom: new Date(parsed.data.effectiveFrom + "T00:00:00.000Z"),
        effectiveTo: parsed.data.effectiveTo ? new Date(parsed.data.effectiveTo + "T00:00:00.000Z") : null,
        dueDay: parsed.data.dueDay ?? null, createdById: auth.session!.userId
      } });
      await tx.auditLog.create({ data: { actorUserId: auth.session!.userId, action: "DUES_PLAN_CREATED", entityType: "DuesPlan", entityId: created.id, afterData: { name: created.name, chargeType: created.chargeType, periodKind: created.periodKind, amount: created.amount.toString(), effectiveFrom: parsed.data.effectiveFrom, effectiveTo: parsed.data.effectiveTo ?? null, dueDay: created.dueDay } } });
      return created;
    });
    return NextResponse.json({ plan }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Aidat planı kaydedilemedi." }, { status: 500 });
  }
}
