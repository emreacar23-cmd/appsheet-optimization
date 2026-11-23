import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import argon2 from "argon2";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";

export const runtime = "nodejs";
const schema = z.object({ apartmentId: z.string().uuid(), username: z.string().trim().min(3).max(80).regex(/^[a-zA-Z0-9._-]+$/) });

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Daire ve kullanıcı adı bilgilerini kontrol edin." }, { status: 400 });
  const username = parsed.data.username.toLocaleLowerCase("tr-TR");
  const temporaryPassword = randomBytes(12).toString("base64url");
  const passwordHash = await argon2.hash(temporaryPassword, { type: argon2.argon2id });
  try {
    const result = await prisma.$transaction(async tx => {
      const apartment = await tx.apartment.findUnique({ where: { id: parsed.data.apartmentId }, select: { id: true, unitNumber: true, status: true } });
      if (!apartment || apartment.status !== "ACTIVE") throw new Error("APARTMENT_UNAVAILABLE");
      const user = await tx.user.create({ data: { username, passwordHash, role: "RESIDENT", mustChangePassword: true } });
      const account = await tx.residentAccount.create({ data: { userId: user.id, apartmentId: apartment.id } });
      await tx.auditLog.create({ data: { actorUserId: auth.session!.userId, action: "RESIDENT_ACCOUNT_CREATED", entityType: "ResidentAccount", entityId: account.id, afterData: { username, apartmentId: apartment.id, unitNumber: apartment.unitNumber } } });
      return { accountId: account.id, username, unitNumber: apartment.unitNumber };
    });
    return NextResponse.json({ ...result, temporaryPassword }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "APARTMENT_UNAVAILABLE") return NextResponse.json({ error: "Daire bulunamadı veya aktif değil." }, { status: 404 });
    return NextResponse.json({ error: "Hesap oluşturulamadı. Bu daireye zaten hesap bağlı olabilir veya kullanıcı adı kullanımda." }, { status: 409 });
  }
}
