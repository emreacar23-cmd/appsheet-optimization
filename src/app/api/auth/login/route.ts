import { NextRequest, NextResponse } from "next/server";
import argon2 from "argon2";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";

export const runtime = "nodejs";
const schema = z.object({
  username: z.string().trim().min(1).max(80),
  password: z.string().min(1).max(200)
});
const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Kullanıcı adı veya parola geçersiz." }, { status: 400 });

  const username = parsed.data.username.toLocaleLowerCase("tr-TR");
  const user = await prisma.user.findUnique({ where: { username } });

  // Keep the response generic so account existence is not disclosed.
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "Kullanıcı adı veya parola hatalı." }, { status: 401 });
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    return NextResponse.json({ error: "Çok fazla başarısız deneme. Bir süre sonra tekrar deneyin." }, { status: 429 });
  }

  const valid = await argon2.verify(user.passwordHash, parsed.data.password).catch(() => false);
  if (!valid) {
    const attempts = user.failedLoginAttempts + 1;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: { increment: 1 },
        lockedUntil: attempts >= MAX_FAILURES ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null
      }
    });
    return NextResponse.json({ error: "Kullanıcı adı veya parola hatalı." }, { status: 401 });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() }
  });
  await createSession({ userId: user.id, role: user.role, username: user.username, sessionVersion: user.sessionVersion });
  return NextResponse.json({ ok: true, mustChangePassword: user.mustChangePassword, role: user.role });
}
