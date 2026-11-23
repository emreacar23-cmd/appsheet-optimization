import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";

export const runtime = "nodejs";
const schema = z.object({
  validTo: z.string().date().optional(),
  fullName: z.string().trim().min(2).max(160).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  relationshipType: z.enum(["OWNER", "RESIDENT", "CONTACT"]).optional(),
  validFrom: z.string().date().optional(),
  isPrimary: z.boolean().optional()
}).refine(data => Object.keys(data).length > 0, { message: "Güncellenecek bilgi bulunamadı." });

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Kişi bilgilerini kontrol edin." }, { status: 400 });

  const relation = await prisma.apartmentPerson.findUnique({
    where: { id },
    include: { person: true }
  });
  if (!relation) return NextResponse.json({ error: "Kişi ilişkisi bulunamadı." }, { status: 404 });

  if (parsed.data.validTo) {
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

  const newStart = parsed.data.validFrom ? new Date(parsed.data.validFrom) : relation.validFrom;
  const newType = parsed.data.relationshipType ?? relation.relationshipType;
  const newPrimary = parsed.data.isPrimary ?? relation.isPrimary;
  if (relation.validTo && newPrimary) return NextResponse.json({ error: "Sona ermiş ilişki yeniden birincil yapılamaz." }, { status: 400 });

  try {
    const updated = await prisma.$transaction(async tx => {
      if (newPrimary) {
        const currentPrimary = await tx.apartmentPerson.findFirst({
          where: {
            id: { not: id },
            apartmentId: relation.apartmentId,
            relationshipType: newType,
            isPrimary: true,
            OR: [{ validTo: null }, { validTo: { gte: newStart } }]
          },
          orderBy: { validFrom: "desc" }
        });
        if (currentPrimary) {
          if (newStart <= currentPrimary.validFrom) throw new Error("PRIMARY_RELATION_CONFLICT");
          const previousDay = new Date(newStart);
          previousDay.setUTCDate(previousDay.getUTCDate() - 1);
          await tx.apartmentPerson.update({ where: { id: currentPrimary.id }, data: { validTo: previousDay, isPrimary: false } });
        }
      }
      const person = await tx.person.update({
        where: { id: relation.personId },
        data: {
          fullName: parsed.data.fullName,
          phone: parsed.data.phone === undefined ? undefined : parsed.data.phone || null
        }
      });
      const updatedRelation = await tx.apartmentPerson.update({
        where: { id },
        data: { relationshipType: parsed.data.relationshipType, validFrom: parsed.data.validFrom ? newStart : undefined, isPrimary: parsed.data.isPrimary === false ? false : newPrimary }
      });
      await tx.auditLog.create({
        data: {
          actorUserId: auth.session!.userId,
          action: "APARTMENT_PERSON_UPDATED",
          entityType: "ApartmentPerson",
          entityId: id,
          beforeData: { fullName: relation.person.fullName, phone: relation.person.phone, relationshipType: relation.relationshipType, validFrom: relation.validFrom.toISOString().slice(0, 10), isPrimary: relation.isPrimary },
          afterData: { fullName: person.fullName, phone: person.phone, relationshipType: updatedRelation.relationshipType, validFrom: updatedRelation.validFrom.toISOString().slice(0, 10), isPrimary: updatedRelation.isPrimary }
        }
      });
      return { person, relation: updatedRelation };
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Kişi bilgileri güncellenemedi. Birincil kişi veya tarih çakışmasını kontrol edin." }, { status: 409 });
  }
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { id } = await context.params;
  const relation = await prisma.apartmentPerson.findUnique({
    where: { id },
    include: { person: true }
  });
  if (!relation) return NextResponse.json({ error: "Kişi kaydı bulunamadı." }, { status: 404 });

  await prisma.$transaction(async tx => {
    await tx.auditLog.create({
      data: {
        actorUserId: auth.session!.userId,
        action: "APARTMENT_PERSON_DELETED",
        entityType: "ApartmentPerson",
        entityId: id,
        beforeData: {
          apartmentId: relation.apartmentId,
          personId: relation.personId,
          fullName: relation.person.fullName,
          phone: relation.person.phone,
          relationshipType: relation.relationshipType,
          validFrom: relation.validFrom.toISOString().slice(0, 10),
          validTo: relation.validTo?.toISOString().slice(0, 10) ?? null,
          isPrimary: relation.isPrimary
        }
      }
    });
    await tx.apartmentPerson.delete({ where: { id } });
    const remainingLinks = await tx.apartmentPerson.count({ where: { personId: relation.personId } });
    if (remainingLinks === 0) {
      await tx.person.delete({ where: { id: relation.personId } });
    }
  });

  return NextResponse.json({ ok: true });
}
