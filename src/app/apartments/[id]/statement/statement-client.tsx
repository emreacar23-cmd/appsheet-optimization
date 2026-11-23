"use client";

import { useEffect, useState } from "react";

type Apartment = { id: string; unitNumber: string; floorLabel: string | null; status: string };
type Statement = {
  apartment: Apartment;
  assessments: Array<{ id: string; periodKey: string; description: string; assessmentDate: string; dueDate: string | null; amount: string; paid: string; remaining: string }>;
  payments: Array<{ id: string; receivedAt: string; amount: string; method: string; status: string; referenceText: string | null; allocated: string; advance: string; allocations: Array<{ amount: string; periodKey: string; description: string }> }>;
  summary: { assessed: string; collected: string; outstanding: string; advance: string };
};
const money = (value: string) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(Number(value));
const date = (value: string) => new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(new Date(value));
const method = (value: string) => value === "CASH" ? "Nakit" : value === "BANK_TRANSFER" ? "Banka transferi" : "Diğer";

export default function ApartmentStatement({ apartment }: { apartment: Apartment }) {
  const [data, setData] = useState<Statement | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { fetch(`/api/apartments/${apartment.id}/statement`, { cache: "no-store" }).then(async response => { const body = await response.json(); if (!response.ok) throw new Error(body.error || "Ekstre yüklenemedi."); return body as Statement; }).then(setData).catch(reason => setError(reason instanceof Error ? reason.message : "Ekstre yüklenemedi.")); }, [apartment.id]);
  return <main className="app-shell">
    <header className="topbar print-hide"><a className="brand" href="/"><span className="brand-mark">A</span><span>Apartman Yönetimi</span></a><a className="back-link" href="/apartments">← Dairelere dön</a></header>
    <section className="welcome"><div><p className="eyebrow">YÖNETİCİ · HESAP EKSTRESİ</p><h1>Daire {apartment.unitNumber}</h1><p className="muted">{apartment.floorLabel || "Kat bilgisi belirtilmemiş"} · {apartment.status === "ACTIVE" ? "Aktif" : "Pasif"}</p></div><button className="primary-button print-hide" onClick={() => window.print()}>Ekstreyi yazdır</button></section>
    {error && <p className="notice error">{error}</p>}
    {!data && !error && <section className="panel"><p className="muted">Hesap ekstresi yükleniyor…</p></section>}
    {data && <>
      <section className="metrics statement-metrics">
        <article className="metric-card"><div className="metric-heading">Toplam tahakkuk</div><strong>{money(data.summary.assessed)}</strong></article>
        <article className="metric-card"><div className="metric-heading">Tahsil edilen</div><strong>{money(data.summary.collected)}</strong></article>
        <article className="metric-card"><div className="metric-heading">Açık borç</div><strong>{money(data.summary.outstanding)}</strong></article>
        <article className="metric-card"><div className="metric-heading">Avans</div><strong>{money(data.summary.advance)}</strong></article>
      </section>
      <section className="panel statement-panel"><div className="list-heading"><div><p className="eyebrow">TAHAKKUK VE MAHSUP</p><h2>Daire borçları</h2></div><span className="muted">{data.assessments.length} kayıt</span></div>
        {data.assessments.length === 0 ? <p className="empty-state">Tahakkuk kaydı bulunmuyor.</p> : <div className="statement-table-wrap"><table className="statement-table"><thead><tr><th>Dönem / açıklama</th><th>Tarih</th><th>Borç</th><th>Mahsup</th><th>Kalan</th></tr></thead><tbody>{data.assessments.map(row => <tr key={row.id}><td><b>{row.periodKey}</b><small>{row.description}</small></td><td>{date(row.assessmentDate)}</td><td>{money(row.amount)}</td><td>{money(row.paid)}</td><td><b>{money(row.remaining)}</b></td></tr>)}</tbody></table></div>}
      </section>
      <section className="panel statement-panel"><div className="list-heading"><div><p className="eyebrow">TAHSİLAT DETAYI</p><h2>Ödeme hareketleri</h2></div><span className="muted">{data.payments.length} kayıt</span></div>
        {data.payments.length === 0 ? <p className="empty-state">Ödeme kaydı bulunmuyor.</p> : <div className="statement-list">{data.payments.map(payment => <article className="statement-payment" key={payment.id}><div className="statement-payment-head"><div><b>{money(payment.amount)}</b><small>{date(payment.receivedAt)} · {method(payment.method)}</small></div><span className={payment.status === "POSTED" ? "state-active" : "state-inactive"}>{payment.status === "POSTED" ? "Geçerli" : "İptal edildi"}</span></div>{payment.referenceText && <p className="muted">Referans: {payment.referenceText}</p>}<div className="payment-breakdown"><span>Mahsup: <b>{money(payment.allocated)}</b></span><span>Avans: <b>{money(payment.advance)}</b></span></div>{payment.allocations.map((allocation,index) => <small className="allocation-detail" key={index}>{allocation.periodKey} · {allocation.description}: {money(allocation.amount)}</small>)}</article>)}</div>}
      </section>
      <p className="footer">Oluşturulma tarihi: {date(new Date().toISOString())} · Apartman Yönetimi</p>
    </>}
  </main>;
}
