import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

const summary = [
  { label: "Kasa bakiyesi", value: "Belirlenmedi", note: "Açılış tutarı henüz doğrulanmadı", icon: "₺" },
  { label: "Toplam tahakkuk", value: "—", note: "Henüz mali kayıt yok", icon: "↗" },
  { label: "Tahsilat", value: "—", note: "Henüz mali kayıt yok", icon: "↓" },
  { label: "Açık daire borcu", value: "—", note: "Tahakkuklar oluşturulduğunda hesaplanır", icon: "≡" }
];

const actions = [
  { title: "Aidat dağıtımı", detail: "Plan oluştur ve dönem tahakkuku dağıt", href: "/dues" as string | null },
  { title: "Tahsilat ve kasa", detail: "Tahsilat, mahsup ve gider kaydı", href: "/finance" as string | null },
  { title: "Gider ekle", detail: "Apartman harcamasını kaydet", href: null as string | null },
  { title: "Daireleri yönet", detail: "Daire ve sakin bilgileri", href: "/apartments" as string | null }
];

export default async function HomePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.mustChangePassword) redirect("/change-password");
  if (session.role !== "ADMIN") redirect("/resident");

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Apartman Yönetimi ana sayfa">
          <span className="brand-mark">A</span>
          <span>Apartman Yönetimi</span>
        </a>
        <div className="topbar-actions"><span className="environment">{session.username}</span><form action="/api/auth/logout" method="post"><button className="logout-button" type="submit">Çıkış</button></form></div>
      </header>

      <section className="welcome">
        <div>
          <p className="eyebrow">YÖNETİM PANELİ</p>
          <h1>Genel bakış</h1>
          <p className="muted">Apartmanınızın mali ve operasyonel durumu</p>
        </div>
        <span className="status-pill">Kurulum aşamasında</span>
      </section>

      <section className="metrics" aria-label="Finansal özet">
        {summary.map((item) => (
          <article className="metric-card" key={item.label}>
            <div className="metric-heading"><span>{item.label}</span><span className="metric-icon">{item.icon}</span></div>
            <strong>{item.value}</strong>
            <small>{item.note}</small>
          </article>
        ))}
      </section>

      <section className="content-grid">
        <article className="panel">
          <div className="panel-heading">
            <div><p className="eyebrow">HIZLI İŞLEMLER</p><h2>Ne yapmak istersiniz?</h2></div>
          </div>
          <div className="action-grid">
            {actions.map((action, index) => (
              action.href ? (
                <a className="action-card action-link" key={action.title} href={action.href}>
                  <span className="action-number">0{index + 1}</span>
                  <span><b>{action.title}</b><small>{action.detail}</small></span>
                  <span className="action-arrow">→</span>
                </a>
              ) : (
                <button className="action-card" key={action.title} type="button" disabled>
                  <span className="action-number">0{index + 1}</span>
                  <span><b>{action.title}</b><small>{action.detail}</small></span>
                  <span className="action-arrow">→</span>
                </button>
              )
            ))}
          </div>
          <p className="footnote">İşlem ekranları backend ve veritabanı bağlantısı tamamlandıkça etkinleştirilecektir.</p>
        </article>

        <aside className="panel next-panel">
          <p className="eyebrow">SONRAKİ AŞAMA</p>
          <h2>Aidat yönetimi</h2>
          <p className="muted">Aidat planları ve dönem tahakkukları önizleme ve yönetici onayıyla oluşturulur. Tahsilat ve kasa kayıtları ayrı tutulur.</p>
          <ul className="check-list">
            <li><span className="check done">✓</span> Bağımsız uygulama iskeleti</li>
            <li><span className="check">2</span> PostgreSQL şeması ve migration</li>
            <li><span className="check">3</span> Güvenli yönetici oturumu</li>
            <li><span className="check">4</span> Daire ve finans işlemleri</li>
          </ul>
        </aside>
      </section>

      <footer className="footer">Bu geliştirme ortamıdır. Henüz gerçek kayıt tutulmaz.</footer>
    </main>
  );
}
