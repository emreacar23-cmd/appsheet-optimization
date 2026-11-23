"use client";

import { useEffect, useState } from "react";

type Summary = {
  apartment: { unitNumber: string; floorLabel: string | null };
  summary: { totalAssessed: string; totalPaid: string; outstanding: string; advance: string };
  assessments: Array<{ id: string; periodKey: string; description: string; assessmentDate: string; dueDate: string | null; amount: string; paid: string; remaining: string }>;
  payments: Array<{ id: string; receivedAt: string; amount: string; method: string; referenceText: string | null; description: string | null; allocated: string; advance: string; allocations: Array<{ amount: string; periodKey: string; description: string }> }>;
};

const money = (value: string) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(Number(value));
const date = (value: string) => new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(new Date(value));
const method = (value: string) => value === "CASH" ? "Nakit" : value === "BANK_TRANSFER" ? "Banka transferi" : "Diğer";

export default function ResidentPortal() {
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/resident/summary", { cache: "no-store" })
      .then(async response => { const body = await response.json(); if (!response.ok) throw new Error(body.error || "Bilgiler yüklenemedi."); return body as Summary; })
      .then(setData).catch(reason => setError(reason instanceof Error ? reason.message : "Bilgiler yüklenemedi."))
      .finally(() => setLoading(false));
  }, []);

  return <main className="app-shell">
    <header className="topbar"><a className="brand" href="/resident"><span className="brand-mark">A</span><span>Apartman Yönetimi</span></a><form action="/api/auth/logout" method="post"><button className="logout-button">Çıkış</button></form></header>
    <section className="welcome"><div><p className="eyebrow">DAİRE SAKİNİ</p><h1>Hesap durumunuz</h1><p className="muted">Aidat tahakkuklarınız ve kayıtlı ödemeleriniz</p></div></section>
    {loading && <section className="panel"><p className="muted">Hesap bilgileriniz yükleniyor…</p></section>}
    {error && <p className="notice error" role="alert">{error}</p>}
    {data && <>
      <section className="panel resident-unit"><div><p className="eyebrow">DAİRENİZ</p><h2>Daire {data.apartment.unitNumber}</h2><p className="muted">{data.apartment.floorLabel || "Kat bilgisi belirtilmemiş"}</p></div><span className="status-pill">Salt okunur hesap</span></section>
      <section className="metrics resident-metrics">
        <article className="metric-card"><div className="metric-heading">Toplam tahakkuk</div><strong>{money(data.summary.totalAssessed)}</strong><small>Hesabınıza işlenen borçlar</small></article>
        <article className="metric-card"><div className="metric-heading">Mahsup edilen</div><strong>{money(data.summary.totalPaid)}</strong><small>Tahakkuklara ayrılan ödemeler</small></article>
        <article className="metric-card"><div className="metric-heading">Açık borç</div><strong>{money(data.summary.outstanding)}</strong><small>Henüz karşılanmamış tahakkuk</small></article>
        <article className="metric-card"><div className="metric-heading">Avans</div><strong>{money(data.summary.advance)}</strong><small>Henüz tahakkuka mahsup edilmemiş ödeme</small></article>
      </section>
      <section className="panel statement-panel"><div className="list-heading"><div><p className="eyebrow">BORÇ DÖKÜMÜ</p><h2>Tahakkuklar</h2></div><span className="muted">{data.assessments.length} kayıt</span></div>
        {data.assessments.length === 0 ? <p className="empty-state">Henüz tahakkuk kaydı bulunmuyor.</p> : <div className="statement-table-wrap"><table className="statement-table"><thead><tr><th>Dönem / açıklama</th><th>Tarih</th><th>Tahakkuk</th><th>Mahsup</th><th>Kalan</th></tr></thead><tbody>{data.assessments.map(row => <tr key={row.id}><td><b>{row.periodKey}</b><small>{row.description}</small></td><td>{date(row.assessmentDate)}</td><td>{money(row.amount)}</td><td>{money(row.paid)}</td><td><b>{money(row.remaining)}</b></td></tr>)}</tbody></table></div>}
      </section>
      <section className="panel statement-panel"><div className="list-heading"><div><p className="eyebrow">TAHSİLAT GEÇMİŞİ</p><h2>Ödemeler</h2></div><span className="muted">Son 100 kayıt</span></div>
        {data.payments.length === 0 ? <p className="empty-state">Henüz ödeme kaydı bulunmuyor.</p> : <div className="statement-list">{data.payments.map(payment => <article className="statement-payment" key={payment.id}><div className="statement-payment-head"><div><b>{money(payment.amount)}</b><small>{date(payment.receivedAt)} · {method(payment.method)}</small></div><span className="state-active">Kaydedildi</span></div>{payment.referenceText && <p className="muted">Referans: {payment.referenceText}</p>}{payment.description && <p className="muted">{payment.description}</p>}<div className="payment-breakdown"><span>Mahsup: <b>{money(payment.allocated)}</b></span><span>Avans: <b>{money(payment.advance)}</b></span></div>{payment.allocations.map((allocation,index) => <small className="allocation-detail" key={index}>{allocation.periodKey} · {allocation.description}: {money(allocation.amount)}</small>)}</article>)}</div>}
      </section>
    </>}
    <footer className="footer">Bu ekran yalnızca bağlı olduğunuz dairenin bilgilerini gösterir. Kayıtlarda hata varsa apartman yöneticisiyle iletişime geçin.</footer>
  </main>;
}
