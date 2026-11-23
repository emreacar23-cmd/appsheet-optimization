import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import argon2 from "argon2";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";

export const runtime = "nodejs";
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const { id } = await context.params;
  const temporaryPassword = randomBytes(12).toString("base64url");
  const passwordHash = await argon2.hash(temporaryPassword, { type: argon2.argon2id });
  try {
    const user = await prisma.$transaction(async tx => {
      const account = await tx.residentAccount.findUnique({ where: { id }, include: { user: true, apartment: true } });
      if (!account) return null;
      const updated = await tx.user.update({ where: { id: account.userId }, data: { passwordHash, mustChangePassword: true, sessionVersion: { increment: 1 }, failedLoginAttempts: 0, lockedUntil: null } });
      await tx.auditLog.create({ data: { actorUserId: auth.session!.userId, action: "RESIDENT_PASSWORD_RESET", entityType: "ResidentAccount", entityId: account.id, beforeData: { sessionVersion: account.user.sessionVersion }, afterData: { sessionVersion: updated.sessionVersion, mustChangePassword: true } } });
      return { username: updated.username, unitNumber: account.apartment.unitNumber };
    });
    if (!user) return NextResponse.json({ error: "Sakin hesabı bulunamadı." }, { status: 404 });
    return NextResponse.json({ ...user, temporaryPassword });
  } catch {
    return NextResponse.json({ error: "Geçici parola oluşturulamadı." }, { status: 500 });
  }
}
