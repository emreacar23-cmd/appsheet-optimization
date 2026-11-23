import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";

export const runtime = "nodejs";
const schema = z.object({ validTo: z.string().date() });

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Geçerli bir ayrılış tarihi girin." }, { status: 400 });
  const relation = await prisma.apartmentPerson.findUnique({ where: { id } });
  if (!relation) return NextResponse.json({ error: "Kişi ilişkisi bulunamadı." }, { status: 404 });
  const end = new Date(parsed.data.validTo);
  if (end < relation.validFrom) return NextResponse.json({ error: "Ayrılış tarihi başlangıçtan önce olamaz." }, { status: 400 });
  const updated = await prisma.$transaction(async tx => {
    const result = await tx.apartmentPerson.update({ where: { id }, data: { validTo: end, isPrimary: false } });
    await tx.auditLog.create({
      data: { actorUserId: auth.session!.userId, action: "APARTMENT_PERSON_ENDED", entityType: "ApartmentPerson", entityId: id, beforeData: { validTo: relation.validTo }, afterData: { validTo: end.toISOString().slice(0, 10) } }
    });
    return result;
  });
  return NextResponse.json({ relation: updated });
}
