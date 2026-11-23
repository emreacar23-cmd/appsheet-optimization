import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";

export const runtime = "nodejs";
const schema = z.object({
  expenseDate: z.iso.date(), categoryId: z.string().uuid(), amount: z.number().finite().positive().max(100000000),
  payee: z.string().trim().max(160).nullable().optional(), description: z.string().trim().min(2).max(500)
});
export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const expenses = await prisma.expense.findMany({ orderBy: { expenseDate: "desc" }, take: 200, include: { category: { select: { name: true } } } });
  return NextResponse.json({ expenses });
}
export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(()=>null));
  if (!parsed.success) return NextResponse.json({ error:"Gider bilgilerini kontrol edin.", details:parsed.error.flatten() },{status:400});
  const data=parsed.data;
  try {
    const expense=await prisma.$transaction(async tx=>{
      const category=await tx.expenseCategory.findUnique({where:{id:data.categoryId}});
      if(!category||category.status!=="ACTIVE")throw new Error("CATEGORY_UNAVAILABLE");
      const created=await tx.expense.create({data:{
        expenseDate:new Date(data.expenseDate+"T00:00:00.000Z"),categoryId:data.categoryId,
        amount:new Prisma.Decimal(data.amount),payee:data.payee||null,description:data.description,
        idempotencyKey:randomUUID(),createdById:auth.session!.userId
      }});
      await tx.cashLedger.create({data:{
        entryDate:new Date(data.expenseDate+"T00:00:00.000Z"),entryType:"EXPENSE",direction:-1,
        amount:new Prisma.Decimal(data.amount),expenseId:created.id,idempotencyKey:randomUUID(),
        createdById:auth.session!.userId,description:data.description
      }});
      await tx.auditLog.create({data:{actorUserId:auth.session!.userId,action:"EXPENSE_RECORDED",entityType:"Expense",entityId:created.id,afterData:{categoryId:data.categoryId,amount:data.amount,payee:data.payee||null,description:data.description}}});
      return created;
    });
    return NextResponse.json({expense},{status:201});
  }catch(error){
    const message=error instanceof Error?error.message:"";
    return NextResponse.json({error:message==="CATEGORY_UNAVAILABLE"?"Aktif gider kategorisi bulunamadı.":"Gider kaydedilemedi."},{status:message==="CATEGORY_UNAVAILABLE"?400:409});
  }
}
