import { NextRequest, NextResponse } from "next/server";
import argon2 from "argon2";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
const schema = z.object({
  setupToken: z.string().min(1).max(256),
  username: z.string().trim().min(3).max(80).regex(/^[a-zA-Z0-9._-]+$/),
  password: z.string().min(12).max(200)
});

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Kurulum bilgileri geçersiz." }, { status: 400 });

  const expected = process.env.ADMIN_SETUP_TOKEN;
  if (!expected || !safeEqual(parsed.data.setupToken, expected)) {
    return NextResponse.json({ error: "Kurulum yetkisi doğrulanamadı." }, { status: 403 });
  }

  const username = parsed.data.username.toLocaleLowerCase("tr-TR");
  const passwordHash = await argon2.hash(parsed.data.password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1
  });

  try {
    const user = await prisma.$transaction(async (tx) => {
      // Serialize first-admin bootstrap requests across application instances.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(741920261)`;
      const existingAdmin = await tx.user.findFirst({ where: { role: "ADMIN" }, select: { id: true } });
      if (existingAdmin) return null;
      return tx.user.create({
        data: { username, passwordHash, role: "ADMIN", status: "ACTIVE", mustChangePassword: false }
      });
    });
    if (!user) return NextResponse.json({ error: "Yönetici hesabı zaten oluşturulmuş." }, { status: 409 });
    return NextResponse.json({ ok: true, userId: user.id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Hesap oluşturulamadı. Kullanıcı adını kontrol edin." }, { status: 409 });
  }
}
