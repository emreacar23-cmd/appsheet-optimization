import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw\u0060SELECT 1\u0060;
    return NextResponse.json({
      status: "ok",
      application: "apartment-management",
      database: "connected"
    });
  } catch {
    return NextResponse.json({
      status: "degraded",
      application: "apartment-management",
      database: "unavailable"
    }, { status: 503 });
  }
}
