import {NextRequest,NextResponse} from "next/server";
import {Prisma} from "@prisma/client";
import {prisma} from "@/lib/prisma";
import {requireAdmin} from "@/lib/require-admin";
export const runtime="nodejs";
export async function GET(request:NextRequest){
 const auth=await requireAdmin();if(auth.response)return auth.response;
 const apartmentId=request.nextUrl.searchParams.get("apartmentId");
 if(!apartmentId)return NextResponse.json({error:"Daire seçilmelidir."},{status:400});
 const apartment=await prisma.apartment.findUnique({where:{id:apartmentId},select:{id:true,unitNumber:true,status:true}});
 if(!apartment)return NextResponse.json({error:"Daire bulunamadı."},{status:404});
 const [assessments,payments]=await Promise.all([
  prisma.assessment.findMany({where:{apartmentId,status:"ACTIVE"},orderBy:[{assessmentDate:"asc"},{createdAt:"asc"}],include:{allocations:{select:{amount:true}}}}),
  prisma.payment.findMany({where:{apartmentId},orderBy:{receivedAt:"desc"},take:100,include:{allocations:{include:{assessment:{select:{periodKey:true,description:true}}}}}})
 ]);
 const debts=assessments.map(a=>{const paid=a.allocations.reduce((s,x)=>s.add(x.amount),new Prisma.Decimal(0));return{id:a.id,periodKey:a.periodKey,description:a.description,assessmentDate:a.assessmentDate.toISOString().slice(0,10),dueDate:a.dueDate?.toISOString().slice(0,10)||null,amount:a.amount.toString(),paid:paid.toString(),remaining:a.amount.sub(paid).toString()};}).filter(a=>Number(a.remaining)>0);
 const paymentRows=payments.map(p=>{const allocated=p.allocations.reduce((s,a)=>s.add(a.amount),new Prisma.Decimal(0));return{id:p.id,receivedAt:p.receivedAt.toISOString(),amount:p.amount.toString(),method:p.paymentMethod,status:p.status,referenceText:p.referenceText,allocated:allocated.toString(),advance:p.status==="POSTED"?p.amount.sub(allocated).toString():"0",allocations:p.allocations.map(a=>({assessmentId:a.assessmentId,amount:a.amount.toString(),periodKey:a.assessment.periodKey,description:a.assessment.description}))};});
 return NextResponse.json({apartment,debts,payments:paymentRows});
}
