"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";

type Plan = { id: string; name: string; chargeType: string; periodKind: string | null; amount: string; effectiveFrom: string; effectiveTo: string | null; dueDay: number | null; status: string };
type Preview = { id: string; status: string; plan: { id: string; name: string; amount: string }; periodKey: string; assessmentDate: string; dueDate: string | null; eligibleCount: number; exemptCount: number; totalAmount: string };
const today = new Date().toISOString().slice(0,10);
const money = (value: string | number) => new Intl.NumberFormat("tr-TR",{style:"currency",currency:"TRY"}).format(Number(value));

export default function DuesManager() {
  const [plans,setPlans]=useState<Plan[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  const [name,setName]=useState("Aylık aidat");
  const [chargeType,setChargeType]=useState("RECURRING");
  const [periodKind,setPeriodKind]=useState("MONTHLY");
  const [amount,setAmount]=useState("");
  const [effectiveFrom,setEffectiveFrom]=useState(today);
  const [effectiveTo,setEffectiveTo]=useState("");
  const [dueDay,setDueDay]=useState("10");
  const [planId,setPlanId]=useState("");
  const [periodKey,setPeriodKey]=useState(today.slice(0,7));
  const [assessmentDate,setAssessmentDate]=useState(today);
  const [dueDate,setDueDate]=useState("");
  const [preview,setPreview]=useState<Preview|null>(null);

  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{const r=await fetch("/api/dues-plans",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Planlar yüklenemedi.");setPlans(d.plans);if(!planId&&d.plans[0])setPlanId(d.plans[0].id);}
    catch(e){setError(e instanceof Error?e.message:"Planlar yüklenemedi.");}finally{setLoading(false);}
  },[planId]);
  useEffect(()=>{void load();},[load]);

  async function createPlan(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setError("");setNotice("");
    try{const r=await fetch("/api/dues-plans",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,chargeType,periodKind:chargeType==="RECURRING"?periodKind:null,amount:Number(amount),effectiveFrom,effectiveTo:effectiveTo||null,dueDay:dueDay?Number(dueDay):null})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Plan kaydedilemedi.");setPlanId(d.plan.id);setNotice("Aidat planı kaydedildi.");setAmount("");await load();}
    catch(e){setError(e instanceof Error?e.message:"Plan kaydedilemedi.");}finally{setBusy(false);}
  }
  async function editPlan(plan:Plan){
    const name=window.prompt("Plan adı:",plan.name); if(name===null)return;
    const amount=window.prompt("Tutar (₺):",plan.amount); if(amount===null)return;
    const chargeType=window.prompt("Ücret türü: RECURRING, ONE_TIME veya SPECIAL",plan.chargeType); if(chargeType===null)return;
    if(!["RECURRING","ONE_TIME","SPECIAL"].includes(chargeType)){setError("Ücret türü geçersiz.");return;}
    let periodKind=plan.periodKind||"MONTHLY";
    if(chargeType==="RECURRING"){const choice=window.prompt("Dönem: MONTHLY, QUARTERLY, YEARLY veya CUSTOM",periodKind);if(choice===null)return;periodKind=choice;if(!["MONTHLY","QUARTERLY","YEARLY","CUSTOM"].includes(periodKind)){setError("Dönem türü geçersiz.");return;}}
    const effectiveFrom=window.prompt("Geçerlilik başlangıcı (YYYY-AA-GG):",plan.effectiveFrom.slice(0,10));if(effectiveFrom===null)return;
    const effectiveTo=window.prompt("Geçerlilik bitişi (YYYY-AA-GG, boş bırakılabilir):",plan.effectiveTo?.slice(0,10)||"");if(effectiveTo===null)return;
    const dueDay=window.prompt("Son ödeme günü (1–31, boş bırakılabilir):",String(plan.dueDay??""));if(dueDay===null)return;
    setBusy(true);setError("");setNotice("");
    try{const response=await fetch("/api/dues-plans/"+plan.id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,amount:Number(amount),chargeType,periodKind:chargeType==="RECURRING"?periodKind:null,effectiveFrom,effectiveTo:effectiveTo||null,dueDay:dueDay?Number(dueDay):null})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Plan güncellenemedi.");setNotice("Aidat planı güncellendi.");await load();}
    catch(e){setError(e instanceof Error?e.message:"Plan güncellenemedi.");}finally{setBusy(false);}
  }
  async function togglePlanStatus(plan:Plan){
    const status=plan.status==="ACTIVE"?"INACTIVE":"ACTIVE";if(!window.confirm("Plan "+(status==="ACTIVE"?"aktif":"pasif")+" yapılsın mı?"))return;
    setBusy(true);setError("");setNotice("");
    try{const response=await fetch("/api/dues-plans/"+plan.id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:plan.name,amount:Number(plan.amount),chargeType:plan.chargeType,periodKind:plan.periodKind,effectiveFrom:plan.effectiveFrom.slice(0,10),effectiveTo:plan.effectiveTo?.slice(0,10)||null,dueDay:plan.dueDay,status})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Plan durumu değiştirilemedi.");setNotice("Aidat planının durumu güncellendi.");await load();}
    catch(e){setError(e instanceof Error?e.message:"Plan durumu değiştirilemedi.");}finally{setBusy(false);}
  }
  async function deletePlan(plan:Plan){
    if(!window.confirm("Bu plan kalıcı olarak silinsin mi? Tahakkuk veya dağıtım kaydı varsa silinemez."))return;
    setBusy(true);setError("");setNotice("");
    try{const response=await fetch("/api/dues-plans/"+plan.id,{method:"DELETE"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Plan silinemedi.");setNotice("Aidat planı silindi.");if(planId===plan.id)setPlanId("");await load();}
    catch(e){setError(e instanceof Error?e.message:"Plan silinemedi.");}finally{setBusy(false);}
  }
  async function makePreview(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setError("");setNotice("");setPreview(null);
    try{const r=await fetch("/api/assessment-batches/preview",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({duesPlanId:planId,periodKey,assessmentDate,dueDate:dueDate||null})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Önizleme oluşturulamadı.");setPreview(d.preview);}
    catch(e){setError(e instanceof Error?e.message:"Önizleme oluşturulamadı.");}finally{setBusy(false);}
  }
  async function confirmPreview(){
    if(!preview||!window.confirm(`${preview.eligibleCount} daireye toplam ${money(preview.totalAmount)} tahakkuk oluşturulacak. Onaylıyor musunuz?`))return;
    setBusy(true);setError("");setNotice("");
    try{const r=await fetch(`/api/assessment-batches/${preview.id}/confirm`,{method:"POST"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Dağıtım onaylanamadı.");setNotice(`${d.createdCount} daire için tahakkuk oluşturuldu.`);setPreview(null);}
    catch(e){setError(e instanceof Error?e.message:"Dağıtım onaylanamadı.");}finally{setBusy(false);}
  }

  return <main className="app-shell">
    <header className="topbar"><a className="brand" href="/"><span className="brand-mark">A</span><span>Apartman Yönetimi</span></a><a className="back-link" href="/">Yönetim paneli</a></header>
    <section className="welcome"><div><p className="eyebrow">MALİ İŞLEMLER</p><h1>Aidat planları ve dağıtım</h1><p className="muted">Önce planı tanımlayın, sonra dairelere tahakkuk önizlemesi oluşturup onaylayın.</p></div></section>
    {error&&<p className="notice error" role="alert">{error}</p>}{notice&&<p className="notice success" role="status">{notice}</p>}
    <section className="panel dues-panel"><p className="eyebrow">01 · AİDAT TANIMI</p><h2>Yeni aidat planı</h2>
      <form onSubmit={createPlan}>
        <div className="form-grid">
          <label>Plan adı<input value={name} onChange={e=>setName(e.target.value)} required maxLength={120}/></label>
          <label>Ücret türü<select value={chargeType} onChange={e=>setChargeType(e.target.value)}><option value="RECURRING">Düzenli aidat</option><option value="ONE_TIME">Tek seferlik</option><option value="SPECIAL">Özel gider payı</option></select></label>
          {chargeType==="RECURRING"&&<label>Dönem<select value={periodKind} onChange={e=>setPeriodKind(e.target.value)}><option value="MONTHLY">Aylık</option><option value="QUARTERLY">3 aylık</option><option value="YEARLY">Yıllık</option><option value="CUSTOM">Özel dönem</option></select></label>}
          <label>Tutar (₺)<input type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} required/></label>
          <label>Geçerlilik başlangıcı<input type="date" value={effectiveFrom} onChange={e=>setEffectiveFrom(e.target.value)} required/></label>
          <label>Geçerlilik bitişi (isteğe bağlı)<input type="date" value={effectiveTo} onChange={e=>setEffectiveTo(e.target.value)}/></label>
          <label>Son ödeme günü (1–31)<input type="number" min="1" max="31" value={dueDay} onChange={e=>setDueDay(e.target.value)}/></label>
        </div><button className="primary-button" disabled={busy}>{busy?"Kaydediliyor…":"Aidat planını kaydet"}</button>
      </form>
    </section>
    <section className="panel dues-panel"><p className="eyebrow">02 · DAĞITIM ÖNİZLEMESİ</p><h2>Dönem tahakkukunu hazırla</h2>
      {loading?<p className="muted">Planlar yükleniyor…</p>:plans.length===0?<p className="muted">Önce bir aidat planı oluşturun.</p>:<form onSubmit={makePreview}>
        <div className="form-grid">
          <label>Aidat planı<select value={planId} onChange={e=>setPlanId(e.target.value)} required>{plans.filter(p=>p.status==="ACTIVE").map(p=><option key={p.id} value={p.id}>{p.name} · {money(p.amount)}</option>)}</select></label>
          <label>Dönem anahtarı<input value={periodKey} onChange={e=>setPeriodKey(e.target.value)} required maxLength={40} placeholder="2026-11"/></label>
          <label>Tahakkuk tarihi<input type="date" value={assessmentDate} onChange={e=>setAssessmentDate(e.target.value)} required/></label>
          <label>Son ödeme tarihi<input type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)}/></label>
        </div><button className="primary-button" disabled={busy||!planId}>{busy?"Hesaplanıyor…":"Dağıtımı önizle"}</button>
      </form>}
      {preview&&<div className="preview-card"><div className="list-heading"><h2>Dağıtım özeti</h2><span className="state-active">Onay bekliyor</span></div>
        <div className="preview-grid"><div><small>Plan</small><b>{preview.plan.name}</b></div><div><small>Dönem</small><b>{preview.periodKey}</b></div><div><small>Tahakkuk alacak daire</small><b>{preview.eligibleCount}</b></div><div><small>Muaf daire</small><b>{preview.exemptCount}</b></div><div><small>Daire başı tutar</small><b>{money(preview.plan.amount)}</b></div><div><small>Toplam tahakkuk</small><b>{money(preview.totalAmount)}</b></div></div>
        <p className="muted">Bu adım henüz daire borcu oluşturmaz. Onay verdiğinizde tahakkuklar kaydedilir. Önizleme sırasında muaf daireler hesaba katılmaz.</p>
        <button className="primary-button" disabled={busy} onClick={()=>void confirmPreview()}>{busy?"İşleniyor…":"Dağıtımı onayla"}</button>
      </div>}
    </section>
    <section className="panel dues-panel"><p className="eyebrow">KAYITLI PLANLAR</p><h2>{plans.length} plan</h2>{plans.length===0?<p className="muted">Henüz kayıtlı plan yok.</p>:plans.map(p=><div className="person-line" key={p.id}><span><b>{p.name}</b><small>{p.chargeType==="RECURRING"?"Düzenli aidat":p.chargeType==="ONE_TIME"?"Tek seferlik":"Özel gider"} · {p.periodKind||"Tek dönem"} · {p.status==="ACTIVE"?"Aktif":"Pasif"} · {p.effectiveFrom.slice(0,10)} · {money(p.amount)}</small></span><div className="details-actions"><button type="button" className="text-button" disabled={busy} onClick={()=>void editPlan(p)}>Düzenle</button><button type="button" className="text-button" disabled={busy} onClick={()=>void togglePlanStatus(p)}>{p.status==="ACTIVE"?"Pasife al":"Aktifleştir"}</button><button type="button" className="text-button danger-text" disabled={busy} onClick={()=>void deletePlan(p)}>Sil</button></div></div>)}</section>
    <footer className="footer">Tahakkuk oluşturmak kasaya tahsilat kaydetmez. Tahsilat ayrı bir mali işlemdir.</footer>
  </main>;
}
