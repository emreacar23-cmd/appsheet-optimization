import { NextRequest,NextResponse } from "next/server";
import {randomUUID} from "node:crypto";
import {z} from "zod";
import {prisma} from "@/lib/prisma";
import {requireAdmin} from "@/lib/require-admin";
export const runtime="nodejs";
const schema=z.object({reason:z.string().trim().min(5).max(500)});
export async function POST(request:NextRequest,context:{params:Promise<{id:string}>}){
 const auth=await requireAdmin();if(auth.response)return auth.response;
 const {id}=await context.params;const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"İptal gerekçesi en az 5 karakter olmalıdır."},{status:400});
 try{
  await prisma.$transaction(async tx=>{
   const expense=await tx.expense.findUnique({where:{id},include:{cashEntry:true}});
   if(!expense||expense.status!=="POSTED"||!expense.cashEntry)throw new Error("NOT_REVERSIBLE");
   const reversed=await tx.cashLedger.findFirst({where:{reversalOfId:expense.cashEntry.id}});
   if(reversed)throw new Error("ALREADY_REVERSED");
   await tx.cashLedger.create({data:{entryDate:new Date(),entryType:"REVERSAL",direction:-expense.cashEntry.direction,amount:expense.cashEntry.amount,reversalOfId:expense.cashEntry.id,idempotencyKey:randomUUID(),createdById:auth.session!.userId,description:"Gider iptali: "+parsed.data.reason}});
   await tx.expense.update({where:{id},data:{status:"REVERSED"}});
   await tx.auditLog.create({data:{actorUserId:auth.session!.userId,action:"EXPENSE_REVERSED",entityType:"Expense",entityId:id,beforeData:{status:"POSTED"},afterData:{status:"REVERSED"},reason:parsed.data.reason}});
  },{isolationLevel:"Serializable"});
  return NextResponse.json({ok:true});
 }catch(error){const m=error instanceof Error?error.message:"";return NextResponse.json({error:m==="NOT_REVERSIBLE"?"Gider bulunamadı veya iptal edilemez.":m==="ALREADY_REVERSED"?"Bu gider daha önce iptal edilmiş.":"Gider iptal edilemedi."},{status:409});}
}
