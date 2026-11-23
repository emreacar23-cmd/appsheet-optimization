import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const COOKIE_NAME = "apartment_session";
const SESSION_SECONDS = 60 * 60 * 8;

function sessionKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 characters");
  }
  return new TextEncoder().encode(secret);
}

export type SessionUser = { userId: string; role: "ADMIN" | "RESIDENT"; username: string; sessionVersion: number; mustChangePassword: boolean };

export async function createSession(user: Omit<SessionUser, "mustChangePassword">) {
  const token = await new SignJWT({ role: user.role, username: user.username })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.userId)
    .setClaim("sv", user.sessionVersion)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(sessionKey());

  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS
  });
}

export async function getSession(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, sessionKey(), { algorithms: ["HS256"] });
    if (!payload.sub || (payload.role !== "ADMIN" && payload.role !== "RESIDENT") || typeof payload.username !== "string") return null;
    if (typeof payload.sv !== "number") return null;
    const current = await prisma.user.findUnique({ where: { id: payload.sub }, select: { role: true, status: true, sessionVersion: true, mustChangePassword: true } });
    if (!current || current.status !== "ACTIVE" || current.role !== payload.role || current.sessionVersion !== payload.sv) return null;
    return { userId: payload.sub, role: payload.role, username: payload.username, sessionVersion: payload.sv, mustChangePassword: current.mustChangePassword };
  } catch {
    return null;
  }
}

export function clearSession(response: NextResponse) {
  response.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0
  });
}

export function unauthorized() {
  return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
}
