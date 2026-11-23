import {redirect} from "next/navigation";
import {getSession} from "@/lib/auth";
import FinanceManager from "./finance-manager";
export default async function FinancePage(){
 const session=await getSession();if(!session)redirect("/login");if(session.mustChangePassword)redirect("/change-password");if(session.role!=="ADMIN")redirect("/resident");
 return <FinanceManager/>;
}
