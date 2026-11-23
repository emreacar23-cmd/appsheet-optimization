import { NextRequest, NextResponse } from "next/server";
import argon2 from "argon2";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession, createSession } from "@/lib/auth";

export const runtime = "nodejs";
const schema = z.object({ currentPassword: z.string().min(1).max(200), newPassword: z.string().min(12).max(200) });
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Oturum süresi doldu. Yeniden giriş yapın." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Yeni parola en az 12 karakter olmalıdır." }, { status: 400 });
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user || user.status !== "ACTIVE") return NextResponse.json({ error: "Hesap bulunamadı." }, { status: 401 });
  const valid = await argon2.verify(user.passwordHash, parsed.data.currentPassword).catch(() => false);
  if (!valid) return NextResponse.json({ error: "Mevcut parola hatalı." }, { status: 400 });
  if (parsed.data.currentPassword === parsed.data.newPassword) return NextResponse.json({ error: "Yeni parola mevcut paroladan farklı olmalıdır." }, { status: 400 });
  const passwordHash = await argon2.hash(parsed.data.newPassword, { type: argon2.argon2id });
  const updated = await prisma.$transaction(async tx => {
    const changed = await tx.user.update({ where: { id: user.id }, data: { passwordHash, mustChangePassword: false, sessionVersion: { increment: 1 }, failedLoginAttempts: 0, lockedUntil: null } });
    await tx.auditLog.create({ data: { actorUserId: user.id, action: "PASSWORD_CHANGED", entityType: "User", entityId: user.id, afterData: { mustChangePassword: false, sessionVersion: changed.sessionVersion } } });
    return changed;
  });
  await createSession({ userId: updated.id, role: updated.role, username: updated.username, sessionVersion: updated.sessionVersion });
  return NextResponse.json({ ok: true, role: updated.role });
}
