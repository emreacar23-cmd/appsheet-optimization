"use client";
import {FormEvent,useCallback,useEffect,useState} from "react";
type Apartment={id:string;unitNumber:string;status:string};
type Debt={id:string;periodKey:string;description:string;assessmentDate:string;dueDate:string|null;amount:string;paid:string;remaining:string};
type Category={id:string;name:string};
type PaymentRow={id:string;receivedAt:string;amount:string;method:string;status:string;referenceText:string|null;allocated:string;advance:string;allocations:{assessmentId:string;amount:string;periodKey:string;description:string}[]};
const today=new Date().toISOString().slice(0,10);
const money=(n:string|number)=>new Intl.NumberFormat("tr-TR",{style:"currency",currency:"TRY"}).format(Number(n));
export default function FinanceManager(){
 const [apartments,setApartments]=useState<Apartment[]>([]);const [apartmentId,setApartmentId]=useState("");
 const [debts,setDebts]=useState<Debt[]>([]);const [payments,setPayments]=useState<PaymentRow[]>([]);
 const [categories,setCategories]=useState<Category[]>([]);const [expenses,setExpenses]=useState<any[]>([]);
 const [cash,setCash]=useState<{openingBalanceSet:boolean;balance:number|null}>({openingBalanceSet:false,balance:null});
 const [tab,setTab]=useState<"payment"|"expense"|"history">("payment");
 const [amount,setAmount]=useState("");const [receivedAt,setReceivedAt]=useState(new Date().toISOString().slice(0,16));const [method,setMethod]=useState("BANK_TRANSFER");const [referenceText,setReferenceText]=useState("");const [description,setDescription]=useState("");
 const [allocations,setAllocations]=useState<Record<string,string>>({});
 const [categoryId,setCategoryId]=useState("");const [newCategory,setNewCategory]=useState("");const [expenseDate,setExpenseDate]=useState(today);const [payee,setPayee]=useState("");const [expenseDescription,setExpenseDescription]=useState("");const [expenseAmount,setExpenseAmount]=useState("");
 const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [notice,setNotice]=useState("");
 const loadBase=useCallback(async()=>{try{
  const [a,c,e,s]=await Promise.all([fetch("/api/apartments",{cache:"no-store"}),fetch("/api/expense-categories",{cache:"no-store"}),fetch("/api/expenses",{cache:"no-store"}),fetch("/api/cash-summary",{cache:"no-store"})]);
  const ad=await a.json(),cd=await c.json(),ed=await e.json(),sd=await s.json();if(a.ok){setApartments(ad.apartments.filter((x:Apartment)=>x.status==="ACTIVE"));if(!apartmentId&&ad.apartments[0])setApartmentId(ad.apartments[0].id);}
  if(c.ok){setCategories(cd.categories);if(!categoryId&&cd.categories[0])setCategoryId(cd.categories[0].id);}if(e.ok)setExpenses(ed.expenses);if(s.ok)setCash(sd);
 }catch{setError("Kayıtlar yüklenemedi.");}},[apartmentId,categoryId]);
 const loadApartment=useCallback(async()=>{if(!apartmentId)return;try{const r=await fetch("/api/apartment-financials?apartmentId="+encodeURIComponent(apartmentId),{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error);setDebts(d.debts);setPayments(d.payments);const initial:Record<string,string>={};d.debts.forEach((x:Debt)=>initial[x.id]="0");setAllocations(initial);}catch(e){setError(e instanceof Error?e.message:"Daire borçları yüklenemedi.");}},[apartmentId]);
 useEffect(()=>{void loadBase();},[loadBase]);useEffect(()=>{void loadApartment();},[loadApartment]);
 const totalAllocated=Object.values(allocations).reduce((s,v)=>s+Number(v||0),0);
 function proposeOldestFirst(value:string){
  let remaining=Math.max(0,Number(value)||0);const proposal:Record<string,string>={};
  for(const debt of debts){const part=Math.min(remaining,Number(debt.remaining));proposal[debt.id]=(Math.floor(part*100+0.000001)/100).toFixed(2);remaining=Math.max(0,Math.round((remaining-part)*100)/100);}
  setAllocations(proposal);
 }
 async function recordPayment(e:FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setError("");setNotice("");try{
  const selected=Object.entries(allocations).filter(([,v])=>Number(v)>0).map(([assessmentId,v])=>({assessmentId,amount:Number(v)}));
  const r=await fetch("/api/payments",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({apartmentId,receivedAt:new Date(receivedAt).toISOString(),amount:Number(amount),paymentMethod:method,referenceText:referenceText||null,description:description||null,allocations:selected})});
  const d=await r.json();if(!r.ok)throw new Error(d.error||"Tahsilat kaydedilemedi.");setNotice(`Tahsilat kaydedildi. Mahsuplaştırılmayan avans: ${money(Number(amount)-totalAllocated)}`);setAmount("");setReferenceText("");setDescription("");await Promise.all([loadApartment(),loadBase()]);
 }catch(e){setError(e instanceof Error?e.message:"Tahsilat kaydedilemedi.");}finally{setBusy(false);}}
 async function editPayment(p:PaymentRow){
  const dateValue=new Date(p.receivedAt);const localDate=new Date(dateValue.getTime()-dateValue.getTimezoneOffset()*60000).toISOString().slice(0,16);
  const dateInput=window.prompt("Tahsilat tarihi (YYYY-AA-GG SS:DD)",localDate);if(dateInput===null)return;
  const amountInput=window.prompt("Tahsilat tutarı (₺)",p.amount);if(amountInput===null)return;
  const nextAmount=Number(amountInput.replace(",", "."));if(!Number.isFinite(nextAmount)||nextAmount<=0){setError("Geçerli bir tahsilat tutarı girin.");return;}
  const methodLabel=p.method==="CASH"?"Nakit":p.method==="BANK_TRANSFER"?"Banka havalesi / EFT":"Diğer";
  const methodInput=window.prompt("Ödeme yöntemi: Nakit / Havale / Diğer",methodLabel);if(methodInput===null)return;
  const methodMap:Record<string,string>={"Nakit":"CASH","Havale":"BANK_TRANSFER","Banka havalesi / EFT":"BANK_TRANSFER","Diğer":"OTHER"};
  const nextMethod=methodMap[methodInput.trim()];if(!nextMethod){setError("Ödeme yöntemi Nakit, Havale veya Diğer olmalıdır.");return;}
  const nextReference=window.prompt("Referans / dekont no",p.referenceText||"");if(nextReference===null)return;
  const nextDescription=window.prompt("Açıklama", "");if(nextDescription===null)return;
  const allocationMap=new Map<string,{label:string;amount:string}>();
  for(const debt of debts)allocationMap.set(debt.id,{label:debt.description+" ("+debt.periodKey+") · kalan "+money(debt.remaining),amount:"0.00"});
  for(const allocation of p.allocations)allocationMap.set(allocation.assessmentId,{label:allocation.description+" ("+allocation.periodKey+")",amount:allocation.amount});
  const nextAllocations:{assessmentId:string;amount:number}[]=[];
  for(const [assessmentId,item] of allocationMap){
   const value=window.prompt("Mahsup: "+item.label+"\nTutar (₺), sıfır girerek mahsupu kaldırabilirsiniz.",item.amount);
   if(value===null)return;
   const n=Number(value.replace(",", "."));if(!Number.isFinite(n)||n<0){setError("Mahsup tutarları sıfır veya pozitif olmalıdır.");return;}
   if(n>0)nextAllocations.push({assessmentId,amount:n});
  }
  const allocated=nextAllocations.reduce((sum,x)=>sum+x.amount,0);
  if(Math.round(allocated*100)>Math.round(nextAmount*100)){setError("Mahsup toplamı tahsilat tutarını aşamaz.");return;}
  if(!window.confirm("Tahsilat bilgileri ve mahsup dağılımı birlikte güncellenecek. Devam edilsin mi?"))return;
  setBusy(true);setError("");setNotice("");
  try{
   const r=await fetch("/api/payments/"+p.id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({receivedAt:new Date(dateInput).toISOString(),amount:nextAmount,paymentMethod:nextMethod,referenceText:nextReference||null,description:nextDescription||null,allocations:nextAllocations})});
   const d=await r.json();if(!r.ok)throw new Error(d.error||"Tahsilat güncellenemedi.");
   setNotice("Tahsilat ve mahsup dağılımı güncellendi.");await Promise.all([loadApartment(),loadBase()]);
  }catch(e){setError(e instanceof Error?e.message:"Tahsilat güncellenemedi.");}finally{setBusy(false);}
 }
 async function addCategory(){if(!newCategory.trim())return;setBusy(true);try{const r=await fetch("/api/expense-categories",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:newCategory})});const d=await r.json();if(!r.ok)throw new Error(d.error);setNewCategory("");setCategoryId(d.category.id);await loadBase();}catch(e){setError(e instanceof Error?e.message:"Kategori eklenemedi.");}finally{setBusy(false);}}
 async function recordExpense(e:FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setError("");setNotice("");try{const r=await fetch("/api/expenses",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({expenseDate,categoryId,amount:Number(expenseAmount),payee:payee||null,description:expenseDescription})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Gider kaydedilemedi.");setNotice("Gider ve kasa hareketi kaydedildi.");setExpenseAmount("");setPayee("");setExpenseDescription("");await loadBase();}catch(e){setError(e instanceof Error?e.message:"Gider kaydedilemedi.");}finally{setBusy(false);}}
 async function reverse(kind:"payments"|"expenses",id:string){const reason=window.prompt("İptal gerekçesini yazın (en az 5 karakter):");if(!reason||reason.trim().length<5)return;if(!window.confirm("Bu kayıt silinmeyecek; ters kasa hareketi oluşturularak iptal edilecek. Devam edilsin mi?"))return;setBusy(true);try{const r=await fetch(`/api/${kind}/${id}/reverse`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reason})});const d=await r.json();if(!r.ok)throw new Error(d.error);setNotice("Kayıt ters hareketle iptal edildi.");await Promise.all([loadBase(),loadApartment()]);}catch(e){setError(e instanceof Error?e.message:"İptal başarısız.");}finally{setBusy(false);}}
 return <main className="app-shell">
  <header className="topbar"><a className="brand" href="/"><span className="brand-mark">A</span><span>Apartman Yönetimi</span></a><a className="back-link" href="/">Yönetim paneli</a></header>
  <section className="welcome"><div><p className="eyebrow">MALİ İŞLEMLER</p><h1>Tahsilat ve kasa</h1><p className="muted">Gerçek para girişleri ve giderler tek kasa defterine işlenir.</p></div></section>
  <section className="panel cash-summary"><div><p className="eyebrow">TEK KASA BAKİYESİ</p><h2>{cash.openingBalanceSet&&cash.balance!==null?money(cash.balance):"Belirlenmedi"}</h2><p className="muted">{cash.openingBalanceSet?"Açılış bakiyesi ve sonraki hareketlerden hesaplanır.":"Açılış tutarı sen doğrulayana kadar girilmeyecek."}</p></div></section>
  {error&&<p className="notice error" role="alert">{error}</p>}{notice&&<p className="notice success" role="status">{notice}</p>}
  <div className="finance-tabs"><button className={tab==="payment"?"selected":""} onClick={()=>setTab("payment")}>Tahsilat</button><button className={tab==="expense"?"selected":""} onClick={()=>setTab("expense")}>Gider</button><button className={tab==="history"?"selected":""} onClick={()=>setTab("history")}>Hareketler</button></div>
  {tab==="payment"&&<section className="panel finance-panel"><p className="eyebrow">YENİ TAHSİLAT</p><h2>Daire ödemesi kaydet</h2><form onSubmit={recordPayment}>
   <div className="form-grid"><label>Daire<select value={apartmentId} onChange={e=>setApartmentId(e.target.value)} required>{apartments.map(a=><option key={a.id} value={a.id}>Daire {a.unitNumber}</option>)}</select></label><label>Tahsilat tarihi<input type="datetime-local" value={receivedAt} onChange={e=>setReceivedAt(e.target.value)} required/></label><label>Tutar (₺)<input type="number" min="0.01" step="0.01" value={amount} onChange={e=>{setAmount(e.target.value);proposeOldestFirst(e.target.value);}} required/></label><label>Ödeme yöntemi<select value={method} onChange={e=>setMethod(e.target.value)}><option value="BANK_TRANSFER">Banka havalesi / EFT</option><option value="CASH">Nakit</option><option value="OTHER">Diğer</option></select></label><label>Referans / dekont no<input value={referenceText} onChange={e=>setReferenceText(e.target.value)} maxLength={160}/></label><label>Açıklama<input value={description} onChange={e=>setDescription(e.target.value)} maxLength={500}/></label></div>
   <div className="allocation-box"><div className="list-heading"><b>Açık borçlara mahsup</b><span>{money(totalAllocated)} / {money(amount||0)}</span></div>{debts.length===0?<p className="muted">Bu daire için açık tahakkuk bulunmuyor. Tahsilat avans olarak kalabilir.</p>:debts.map(d=><div className="allocation-row" key={d.id}><span><b>{d.description}</b><small>{d.periodKey} · Kalan {money(d.remaining)}</small></span><input aria-label={d.periodKey+" mahsup tutarı"} type="number" min="0" max={Math.min(Number(d.remaining),Number(amount||0))} step="0.01" value={allocations[d.id]??"0"} onChange={e=>setAllocations(v=>({...v,[d.id]:e.target.value}))}/></div>)}
   <p className="muted">İlk öneri en eski açık borçtan başlar; tutarları değiştirebilirsiniz. Mahsuplaştırılmayan tutar daire avansı olarak kalır.</p></div>
   <button className="primary-button" disabled={busy||!apartmentId||Number(amount)<=0||totalAllocated>Number(amount)+0.000001}>{busy?"Kaydediliyor…":"Tahsilatı kaydet"}</button>
  </form></section>}
  {tab==="expense"&&<section className="panel finance-panel"><p className="eyebrow">YENİ GİDER</p><h2>Apartman gideri kaydet</h2><form onSubmit={recordExpense}>
   <div className="form-grid"><label>Gider tarihi<input type="date" value={expenseDate} onChange={e=>setExpenseDate(e.target.value)} required/></label><label>Tutar (₺)<input type="number" min="0.01" step="0.01" value={expenseAmount} onChange={e=>setExpenseAmount(e.target.value)} required/></label><label>Kategori<select value={categoryId} onChange={e=>setCategoryId(e.target.value)} required><option value="">Kategori seçin</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Ödeme yapılan kişi / firma<input value={payee} onChange={e=>setPayee(e.target.value)} maxLength={160}/></label><label className="span-all">Açıklama<input value={expenseDescription} onChange={e=>setExpenseDescription(e.target.value)} required minLength={2} maxLength={500}/></label></div><button className="primary-button" disabled={busy||!categoryId}>Gideri kaydet</button>
  </form><div className="category-add"><input value={newCategory} onChange={e=>setNewCategory(e.target.value)} placeholder="Yeni gider kategorisi"/><button className="subtle-button" disabled={busy||!newCategory.trim()} onClick={()=>void addCategory()}>Kategori ekle</button></div></section>}
  {tab==="history"&&<section className="panel finance-panel"><p className="eyebrow">SON KAYITLAR</p><h2>Tahsilatlar</h2>{payments.map(p=><div className="ledger-row" key={p.id}><span><b>{money(p.amount)} · {p.method==="BANK_TRANSFER"?"Havale/EFT":p.method==="CASH"?"Nakit":"Diğer"}</b><small>{new Date(p.receivedAt).toLocaleString("tr-TR")} · Mahsup {money(p.allocated)} · Avans {money(p.advance)} · {p.status==="POSTED"?"Aktif":"İptal"}</small></span>{p.status==="POSTED"&&<span className="row-actions"><button className="text-button" disabled={busy} onClick={()=>void editPayment(p)}>Düzenle</button><button className="text-button danger-text" disabled={busy} onClick={()=>void reverse("payments",p.id)}>İptal et</button></span>}</div>)}<h2 className="history-subtitle">Giderler</h2>{expenses.map(x=><div className="ledger-row" key={x.id}><span><b>{money(x.amount)} · {x.category?.name}</b><small>{x.expenseDate.slice(0,10)} · {x.description} · {x.status==="POSTED"?"Aktif":"İptal"}</small></span>{x.status==="POSTED"&&<button className="text-button danger-text" disabled={busy} onClick={()=>void reverse("expenses",x.id)}>İptal et</button>}</div>)}</section>}
  <footer className="footer">Tahakkuk borçtur; tahsilat gerçek para girişidir. Mahsup yeni gelir oluşturmaz.</footer>
 </main>;
}
