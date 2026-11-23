"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function ChangePasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (newPassword !== confirm) { setError("Yeni parolalar eşleşmiyor."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/change-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword, newPassword }) });
      const data = await response.json();
      if (!response.ok) { setError(data.error || "Parola değiştirilemedi."); return; }
      router.replace(data.role === "ADMIN" ? "/" : "/resident"); router.refresh();
    } catch { setError("Sunucuya ulaşılamadı."); } finally { setBusy(false); }
  }
  return <main className="login-shell"><form className="login-card" onSubmit={submit}>
    <div className="brand-mark login-mark">A</div><p className="eyebrow">HESAP GÜVENLİĞİ</p><h1>Parolanızı yenileyin</h1>
    <p className="muted login-intro">İlk girişte geçici parolanızı değiştirmeniz gerekir. Yeni parola en az 12 karakter olmalıdır.</p>
    <label htmlFor="currentPassword">Geçici / mevcut parola</label><input id="currentPassword" type="password" autoComplete="current-password" value={currentPassword} onChange={e=>setCurrent(e.target.value)} required />
    <label htmlFor="newPassword">Yeni parola</label><input id="newPassword" type="password" autoComplete="new-password" minLength={12} value={newPassword} onChange={e=>setNext(e.target.value)} required />
    <label htmlFor="confirmPassword">Yeni parola (tekrar)</label><input id="confirmPassword" type="password" autoComplete="new-password" minLength={12} value={confirm} onChange={e=>setConfirm(e.target.value)} required />
    {error && <p className="login-error" role="alert">{error}</p>}<button className="login-submit" disabled={busy}>{busy ? "Kaydediliyor…" : "Parolayı değiştir"}</button>
  </form></main>;
}
