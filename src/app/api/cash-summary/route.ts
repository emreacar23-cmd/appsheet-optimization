import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";
export const runtime="nodejs";
export async function GET(){
 const auth=await requireAdmin();if(auth.response)return auth.response;
 const opening=await prisma.cashLedger.findFirst({where:{entryType:"OPENING_BALANCE"},select:{id:true}});
 if(!opening)return NextResponse.json({openingBalanceSet:false,balance:null,message:"Açılış bakiyesi belirlenmedi."});
 const entries=await prisma.cashLedger.findMany({select:{direction:true,amount:true}});
 const balance=entries.reduce((sum,e)=>sum+e.amount.toNumber()*e.direction,0);
 return NextResponse.json({openingBalanceSet:true,balance:Math.round(balance*100)/100});
}
