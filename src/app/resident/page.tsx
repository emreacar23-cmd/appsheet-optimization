import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

export default async function ResidentPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "RESIDENT") redirect("/");

  return (
    <main className="login-shell">
      <section className="login-card">
        <div className="brand-mark login-mark">A</div>
        <p className="eyebrow">DAİRE SAKİNİ</p>
        <h1>Hoş geldiniz</h1>
        <p className="muted login-intro">Bu hesap yalnızca bağlı olduğu dairenin bilgilerine erişebilir. Sakin ekranı henüz geliştirme aşamasındadır.</p>
        <p className="login-footnote">Oturum: {session.username}</p>
        <form action="/api/auth/logout" method="post"><button className="login-submit" type="submit">Güvenli çıkış</button></form>
      </section>
    </main>
  );
}
