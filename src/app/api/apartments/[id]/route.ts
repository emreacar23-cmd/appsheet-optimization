import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";

export const runtime = "nodejs";
const updateSchema = z.object({
  unitNumber: z.string().trim().min(1).max(20).optional(),
  floorLabel: z.string().trim().max(40).nullable().optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  duesExempt: z.boolean().optional(),
  exemptionReason: z.string().trim().max(500).nullable().optional(),
  exemptionStart: z.string().date().nullable().optional(),
  exemptionEnd: z.string().date().nullable().optional()
}).refine(data => !data.duesExempt || Boolean(data.exemptionReason), {
  message: "Aidat muafiyeti için gerekçe zorunludur.", path: ["exemptionReason"]
}).refine(data => !data.exemptionStart || !data.exemptionEnd || data.exemptionEnd >= data.exemptionStart, {
  message: "Muafiyet bitiş tarihi başlangıçtan önce olamaz.", path: ["exemptionEnd"]
});

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { id } = await context.params;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Daire bilgilerini kontrol edin.", details: parsed.error.flatten() }, { status: 400 });
  const before = await prisma.apartment.findUnique({ where: { id } });
  if (!before) return NextResponse.json({ error: "Daire bulunamadı." }, { status: 404 });
  try {
    const apartment = await prisma.$transaction(async tx => {
      const updated = await tx.apartment.update({
        where: { id },
        data: {
          ...parsed.data,
          exemptionStart: parsed.data.exemptionStart === undefined ? undefined : parsed.data.exemptionStart ? new Date(parsed.data.exemptionStart) : null,
          exemptionEnd: parsed.data.exemptionEnd === undefined ? undefined : parsed.data.exemptionEnd ? new Date(parsed.data.exemptionEnd) : null,
          exemptionReason: parsed.data.duesExempt === false ? null : parsed.data.exemptionReason
        }
      });
      await tx.auditLog.create({
        data: { actorUserId: auth.session!.userId, action: "APARTMENT_UPDATED", entityType: "Apartment", entityId: id, beforeData: { unitNumber: before.unitNumber, floorLabel: before.floorLabel, status: before.status, duesExempt: before.duesExempt, exemptionReason: before.exemptionReason }, afterData: { unitNumber: updated.unitNumber, floorLabel: updated.floorLabel, status: updated.status, duesExempt: updated.duesExempt, exemptionReason: updated.exemptionReason } }
      });
      return updated;
    });
    return NextResponse.json({ apartment });
  } catch {
    return NextResponse.json({ error: "Daire güncellenemedi." }, { status: 409 });
  }
}
