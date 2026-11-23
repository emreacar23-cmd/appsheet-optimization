import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";
export const runtime="nodejs";
const schema=z.object({name:z.string().trim().min(2).max(80)});
export async function GET(){
 const auth=await requireAdmin();if(auth.response)return auth.response;
 const categories=await prisma.expenseCategory.findMany({where:{status:"ACTIVE"},orderBy:{name:"asc"}});
 return NextResponse.json({categories});
}
export async function POST(request:NextRequest){
 const auth=await requireAdmin();if(auth.response)return auth.response;
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Kategori adı geçersiz."},{status:400});
 try{
  const category=await prisma.$transaction(async tx=>{
   const created=await tx.expenseCategory.create({data:{name:parsed.data.name}});
   await tx.auditLog.create({data:{actorUserId:auth.session!.userId,action:"EXPENSE_CATEGORY_CREATED",entityType:"ExpenseCategory",entityId:created.id,afterData:{name:created.name}}});
   return created;
  });
  return NextResponse.json({category},{status:201});
 }catch{return NextResponse.json({error:"Bu gider kategorisi zaten mevcut olabilir."},{status:409});}
}
