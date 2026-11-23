import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export default async function ResidentPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.mustChangePassword) redirect("/change-password");
  if (session.role !== "RESIDENT") redirect("/");
  const account = await prisma.residentAccount.findUnique({
    where: { userId: session.userId },
    include: { apartment: { include: { people: { where: { OR: [{ validTo: null }, { validTo: { gte: new Date() } }] }, include: { person: { select: { fullName: true } } }, orderBy: [{ isPrimary: "desc" }, { validFrom: "desc" }] } } }
  });
  if (!account) return <main className="login-shell"><section className="login-card"><h1>Hesap bağlantısı bulunamadı</h1><p className="muted">Lütfen apartman yöneticisiyle iletişime geçin.</p><form action="/api/auth/logout" method="post"><button className="login-submit">Güvenli çıkış</button></form></section></main>;
  return <main className="app-shell">
    <header className="topbar"><a className="brand" href="/resident"><span className="brand-mark">A</span><span>Apartman Yönetimi</span></a><form action="/api/auth/logout" method="post"><button className="logout-button">Çıkış</button></form></header>
    <section className="welcome"><div><p className="eyebrow">DAİRE SAKİNİ</p><h1>Hoş geldiniz</h1><p className="muted">Yalnızca bağlı olduğunuz daireye ait bilgiler gösterilir.</p></div></section>
    <section className="panel"><p className="eyebrow">DAİRENİZ</p><h2>Daire {account.apartment.unitNumber}</h2><p className="muted">{account.apartment.floorLabel || "Kat bilgisi belirtilmemiş"}</p>
      <div className="people-list">{account.apartment.people.map(link => <div className="person-line" key={link.id}><span><b>{link.person.fullName}</b><small>{link.relationshipType === "OWNER" ? "Malik" : link.relationshipType === "RESIDENT" ? "Sakin" : "İrtibat"}{link.isPrimary ? " · Birincil kişi" : ""}</small></span></div>)}</div>
    </section>
    <footer className="footer">Aidat ve ödeme geçmişi ekranı sonraki geliştirme paketinde açılacaktır.</footer>
  </main>;
}
