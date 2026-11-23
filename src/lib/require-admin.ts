import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export async function requireAdmin() {
  const session = await getSession();
  if (!session) return { session: null, response: NextResponse.json({ error: "Oturum gerekli." }, { status: 401 }) };
  if (session.mustChangePassword) return { session: null, response: NextResponse.json({ error: "Devam etmek için önce parolanızı değiştirin." }, { status: 403 }) };
  if (session.role !== "ADMIN") return { session: null, response: NextResponse.json({ error: "Bu işlem için yetkiniz yok." }, { status: 403 }) };
  return { session, response: null };
}
