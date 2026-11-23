import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";

export const runtime = "nodejs";
const schema = z.object({
  fullName: z.string().trim().min(2).max(160),
  phone: z.string().trim().max(40).optional().nullable(),
  email: z.string().trim().email().max(200).optional().nullable(),
  relationshipType: z.enum(["OWNER", "RESIDENT", "CONTACT"]),
  validFrom: z.string().date(),
  isPrimary: z.boolean().default(false)
});

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { id: apartmentId } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Kişi bilgilerini kontrol edin.", details: parsed.error.flatten() }, { status: 400 });
  const apartment = await prisma.apartment.findUnique({ where: { id: apartmentId }, select: { id: true } });
  if (!apartment) return NextResponse.json({ error: "Daire bulunamadı." }, { status: 404 });

  try {
    const link = await prisma.$transaction(async tx => {
      if (parsed.data.isPrimary) {
        await tx.apartmentPerson.updateMany({
          where: { apartmentId, relationshipType: parsed.data.relationshipType, isPrimary: true, validTo: null },
          data: { validTo: new Date(new Date(parsed.data.validFrom).getTime() - 86400000), isPrimary: false }
        });
      }
      const person = await tx.person.create({
        data: {
          fullName: parsed.data.fullName,
          phone: parsed.data.phone || null,
          email: parsed.data.email || null,
          apartments: { create: {
            apartmentId,
            relationshipType: parsed.data.relationshipType,
            validFrom: new Date(parsed.data.validFrom),
            isPrimary: parsed.data.isPrimary
          } }
        },
        include: { apartments: true }
      });
      const relation = person.apartments[0];
      await tx.auditLog.create({
        data: { actorUserId: auth.session!.userId, action: "APARTMENT_PERSON_ADDED", entityType: "ApartmentPerson", entityId: relation.id, afterData: { apartmentId, personId: person.id, fullName: person.fullName, relationshipType: relation.relationshipType, validFrom: parsed.data.validFrom } }
      });
      return { person, relation };
    });
    return NextResponse.json({ ...link }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Kişi daireye eklenemedi." }, { status: 409 });
  }
}
