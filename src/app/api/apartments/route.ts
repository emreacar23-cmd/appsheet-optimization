import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";

export const runtime = "nodejs";
const createSchema = z.object({
  unitNumber: z.string().trim().min(1).max(20),
  floorLabel: z.string().trim().max(40).optional().nullable(),
  duesExempt: z.boolean().optional().default(false),
  exemptionReason: z.string().trim().max(500).optional().nullable()
});

export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const apartments = await prisma.apartment.findMany({
    orderBy: [{ status: "asc" }, { unitNumber: "asc" }],
    include: {
      people: {
        where: { OR: [{ validTo: null }, { validTo: { gte: new Date() } }] },
        include: { person: { select: { id: true, fullName: true, phone: true } } },
        orderBy: [{ isPrimary: "desc" }, { validFrom: "desc" }]
      },
      residentAccount: { select: { id: true, user: { select: { username: true, status: true } } } }
    }
  });
  const collator = new Intl.Collator("tr", { numeric: true, sensitivity: "base" });
  apartments.sort((a, b) => collator.compare(a.unitNumber, b.unitNumber));
  return NextResponse.json({ apartments });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Daire bilgilerini kontrol edin.", details: parsed.error.flatten() }, { status: 400 });
  if (parsed.data.duesExempt && !parsed.data.exemptionReason) {
    return NextResponse.json({ error: "Aidat muafiyeti için gerekçe zorunludur." }, { status: 400 });
  }
  try {
    const apartment = await prisma.$transaction(async tx => {
      const created = await tx.apartment.create({
        data: {
          unitNumber: parsed.data.unitNumber,
          floorLabel: parsed.data.floorLabel || null,
          duesExempt: parsed.data.duesExempt,
          exemptionReason: parsed.data.duesExempt ? parsed.data.exemptionReason : null,
          exemptionStart: parsed.data.duesExempt ? new Date(new Date().toISOString().slice(0, 10)) : null
        }
      });
      await tx.auditLog.create({
        data: { actorUserId: auth.session!.userId, action: "APARTMENT_CREATED", entityType: "Apartment", entityId: created.id, afterData: { unitNumber: created.unitNumber, floorLabel: created.floorLabel, duesExempt: created.duesExempt } }
      });
      return created;
    });
    return NextResponse.json({ apartment }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Daire eklenemedi. Daire numarası daha önce kullanılmış olabilir." }, { status: 409 });
  }
}
