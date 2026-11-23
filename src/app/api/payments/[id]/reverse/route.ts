import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";
export const runtime="nodejs";
const schema=z.object({reason:z.string().trim().min(5).max(500)});
export async function POST(request:NextRequest,context:{params:Promise<{id:string}>}){
 const auth=await requireAdmin();if(auth.response)return auth.response;
 const {id}=await context.params;const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"İptal gerekçesi en az 5 karakter olmalıdır."},{status:400});
 try{
  await prisma.$transaction(async tx=>{
   const payment=await tx.payment.findUnique({where:{id},include:{cashEntry:true,allocations:true}});
   if(!payment||payment.status!=="POSTED"||!payment.cashEntry)throw new Error("NOT_REVERSIBLE");
   if(payment.allocations.length>0)throw new Error("HAS_ALLOCATIONS");
   const reversed=await tx.cashLedger.findFirst({where:{reversalOfId:payment.cashEntry.id}});
   if(reversed)throw new Error("ALREADY_REVERSED");
   await tx.cashLedger.create({data:{entryDate:new Date(),entryType:"REVERSAL",direction:-payment.cashEntry.direction,amount:payment.cashEntry.amount,reversalOfId:payment.cashEntry.id,idempotencyKey:randomUUID(),createdById:auth.session!.userId,description:"Tahsilat iptali: "+parsed.data.reason}});
   await tx.payment.update({where:{id},data:{status:"REVERSED"}});
   await tx.auditLog.create({data:{actorUserId:auth.session!.userId,action:"PAYMENT_REVERSED",entityType:"Payment",entityId:id,beforeData:{status:"POSTED"},afterData:{status:"REVERSED"},reason:parsed.data.reason}});
  },{isolationLevel:"Serializable"});
  return NextResponse.json({ok:true});
 }catch(error){const m=error instanceof Error?error.message:"";return NextResponse.json({error:m==="NOT_REVERSIBLE"?"Tahsilat bulunamadı veya iptal edilemez.":m==="ALREADY_REVERSED"?"Bu tahsilat daha önce iptal edilmiş.":m==="HAS_ALLOCATIONS"?"Mahsuplaştırılmış tahsilatın iptali için önce mahsupların ters kayıtları gerekir; bu işlem henüz desteklenmiyor.":"Tahsilat iptal edilemedi."},{status:409});}
}
