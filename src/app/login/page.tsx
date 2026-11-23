"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "Giriş yapılamadı.");
        return;
      }
      router.replace(data.mustChangePassword ? "/change-password" : data.role === "ADMIN" ? "/" : "/resident");
      router.refresh();
    } catch {
      setError("Sunucuya ulaşılamadı. Lütfen tekrar deneyin.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-shell">
      <form className="login-card" onSubmit={submit}>
        <div className="brand-mark login-mark">A</div>
        <p className="eyebrow">GÜVENLİ YÖNETİM</p>
        <h1>Tekrar hoş geldiniz</h1>
        <p className="muted login-intro">Apartman yönetim paneline giriş yapın.</p>
        <label htmlFor="username">Kullanıcı adı</label>
        <input id="username" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} required maxLength={80} />
        <label htmlFor="password">Parola</label>
        <input id="password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required maxLength={200} />
        {error && <p className="login-error" role="alert">{error}</p>}
        <button className="login-submit" type="submit" disabled={busy}>{busy ? "Kontrol ediliyor…" : "Giriş yap"}</button>
        <p className="login-footnote">Hesap oluşturma işlemi yalnızca sistem yöneticisi tarafından yapılır.</p>
      </form>
    </main>
  );
}
