"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type PersonLink = {
  id: string;
  relationshipType: "OWNER" | "RESIDENT" | "CONTACT";
  validFrom: string;
  validTo: string | null;
  isPrimary: boolean;
  person: { id: string; fullName: string; phone: string | null };
};
type Apartment = {
  id: string;
  unitNumber: string;
  floorLabel: string | null;
  status: "ACTIVE" | "INACTIVE";
  duesExempt: boolean;
  exemptionReason: string | null;
  people: PersonLink[];
  residentAccount: { id: string; user: { username: string; status: string } } | null;
};

const today = new Date().toISOString().slice(0, 10);
const relationshipLabels = { OWNER: "Malik", RESIDENT: "Sakin", CONTACT: "İrtibat" };

export default function ApartmentManager() {
  const [apartments, setApartments] = useState<Apartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [unitNumber, setUnitNumber] = useState("");
  const [floorLabel, setFloorLabel] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [personForm, setPersonForm] = useState({ fullName: "", phone: "", relationshipType: "RESIDENT" as "OWNER" | "RESIDENT" | "CONTACT", validFrom: today, isPrimary: true });
  const [accountUsername, setAccountUsername] = useState("");
  const [credential, setCredential] = useState<{ username: string; password: string; unitNumber: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/apartments", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Daireler yüklenemedi.");
      setApartments(data.apartments);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bir hata oluştu.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function createApartment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/apartments", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unitNumber, floorLabel: floorLabel || null })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Daire eklenemedi.");
      setUnitNumber(""); setFloorLabel(""); setShowNew(false);
      setNotice("Daire eklendi."); await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Daire eklenemedi.");
    } finally { setBusy(false); }
  }

  async function addPerson(event: FormEvent<HTMLFormElement>, apartmentId: string) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/apartments/${apartmentId}/people`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(personForm)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Kişi eklenemedi.");
      setPersonForm({ fullName: "", phone: "", relationshipType: "RESIDENT", validFrom: today, isPrimary: true });
      setNotice("Kişi daireye eklendi."); await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kişi eklenemedi.");
    } finally { setBusy(false); }
  }

  async function createAccount(event: FormEvent<HTMLFormElement>, apartment: Apartment) {
    event.preventDefault(); setBusy(true); setError(""); setNotice(""); setCredential(null);
    try {
      const response = await fetch("/api/resident-accounts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ apartmentId: apartment.id, username: accountUsername || `daire${apartment.unitNumber}` }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Hesap oluşturulamadı.");
      setCredential({ username: data.username, password: data.temporaryPassword, unitNumber: data.unitNumber });
      setAccountUsername(""); setNotice("Sakin hesabı oluşturuldu. Geçici parola yalnızca bu ekranda gösterilir."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Hesap oluşturulamadı."); }
    finally { setBusy(false); }
  }

  async function resetAccount(accountId: string) {
    if (!window.confirm("Bu hesabın mevcut oturumları kapatılacak ve yeni geçici parola üretilecek. Devam edilsin mi?")) return;
    setBusy(true); setError(""); setCredential(null);
    try {
      const response = await fetch(`/api/resident-accounts/${accountId}/reset`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Parola sıfırlanamadı.");
      setCredential({ username: data.username, password: data.temporaryPassword, unitNumber: data.unitNumber });
      setNotice("Geçici parola üretildi. Önceki oturumlar geçersiz kılındı."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Parola sıfırlanamadı."); }
    finally { setBusy(false); }
  }

  async function deletePerson(link: PersonLink) {
    if (!window.confirm(`"${link.person.fullName}" kişisini bu daireden silmek istiyor musunuz?`)) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/apartment-people/${link.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Kişi silinemedi.");
      setNotice("Kişi daireden silindi."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Kişi silinemedi."); }
    finally { setBusy(false); }
  }

  async function editPerson(link: PersonLink) {
    const fullName = window.prompt("Ad soyad:", link.person.fullName);
    if (fullName === null) return;
    const phone = window.prompt("Telefon (boş bırakılabilir):", link.person.phone || "");
    if (phone === null) return;
    const relationshipChoice = window.prompt("İlişki türü: Malik, Sakin veya İrtibat", relationshipLabels[link.relationshipType]);
    if (relationshipChoice === null) return;
    const relationshipMap: Record<string, "OWNER" | "RESIDENT" | "CONTACT"> = {
      "Malik": "OWNER", "Sakin": "RESIDENT", "İrtibat": "CONTACT"
    };
    const relationshipType = relationshipMap[relationshipChoice.trim()];
    if (!relationshipType) {
      setError("İlişki türü Malik, Sakin veya İrtibat olmalıdır."); return;
    }
    const validFrom = window.prompt("Başlangıç tarihi (YYYY-AA-GG):", link.validFrom.slice(0, 10));
    if (validFrom === null) return;
    const primaryAnswer = window.prompt("Birincil kişi olsun mu? E/H", link.isPrimary ? "E" : "H");
    if (primaryAnswer === null) return;
    if (!["E", "H"].includes(primaryAnswer.toLocaleUpperCase("tr-TR"))) { setError("Birincil kişi yanıtı E veya H olmalıdır."); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(validFrom)) { setError("Tarih YYYY-AA-GG biçiminde olmalıdır."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/apartment-people/${link.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(), phone: phone.trim() || null,
          relationshipType, validFrom, isPrimary: primaryAnswer.toLocaleUpperCase("tr-TR") === "E"
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Kişi bilgileri güncellenemedi.");
      setNotice("Kişi bilgileri güncellendi ve işlem kayda alındı."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Kişi güncellenemedi."); }
    finally { setBusy(false); }
  }

  async function editApartment(apartment: Apartment) {
    const unitNumber = window.prompt("Daire numarası:", apartment.unitNumber);
    if (unitNumber === null) return;
    const floorLabel = window.prompt("Kat / konum (boş bırakılabilir):", apartment.floorLabel || "");
    if (floorLabel === null) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/apartments/${apartment.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unitNumber: unitNumber.trim(), floorLabel: floorLabel.trim() || null })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Daire bilgileri güncellenemedi.");
      setNotice("Daire bilgileri güncellendi ve işlem kayda alındı."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Daire güncellenemedi."); }
    finally { setBusy(false); }
  }

  async function toggleStatus(apartment: Apartment) {
    const status = apartment.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    if (!window.confirm(`${apartment.unitNumber} numaralı daire ${status === "ACTIVE" ? "aktif" : "pasif"} yapılsın mı?`)) return;
    try {
      const response = await fetch(`/api/apartments/${apartment.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Daire durumu değiştirilemedi.");
      setNotice("Daire durumu güncellendi."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "İşlem başarısız."); }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/"><span className="brand-mark">A</span><span>Apartman Yönetimi</span></a>
        <a className="back-link" href="/">Yönetim paneli</a>
      </header>
      <section className="welcome">
        <div><p className="eyebrow">YÖNETİM</p><h1>Daireler ve sakinler</h1><p className="muted">Daireleri, malik ve sakin ilişkilerini tarihçeli yönetin.</p></div>
        <button className="primary-button" onClick={() => setShowNew(v => !v)}>{showNew ? "Vazgeç" : "+ Daire ekle"}</button>
      </section>

      {error && <p className="notice error" role="alert">{error}</p>}
      {notice && <p className="notice success" role="status">{notice}</p>}
      {credential && <section className="panel credential-panel"><div><p className="eyebrow">GEÇİCİ GİRİŞ BİLGİSİ · DAİRE {credential.unitNumber}</p><b>Kullanıcı adı: {credential.username}</b><p className="credential-password">Geçici parola: {credential.password}</p><p className="muted">Bu parolayı güvenli şekilde sakine iletin. İlk girişte değiştirmesi zorunludur; bu ekrandan ayrıldığınızda parola tekrar gösterilmez.</p></div><button className="subtle-button" onClick={() => { void navigator.clipboard.writeText(`Kullanıcı adı: ${credential.username}\\nGeçici parola: ${credential.password}`); setNotice("Giriş bilgileri panoya kopyalandı."); }}>Kopyala</button></section>}

      {showNew && <form className="panel apartment-form" onSubmit={createApartment}>
        <h2>Yeni daire</h2>
        <div className="form-grid">
          <label>Daire numarası<input value={unitNumber} onChange={e => setUnitNumber(e.target.value)} required maxLength={20} placeholder="Örn. 1" /></label>
          <label>Kat / konum (isteğe bağlı)<input value={floorLabel} onChange={e => setFloorLabel(e.target.value)} maxLength={40} placeholder="Örn. 2. kat" /></label>
        </div>
        <button className="primary-button" disabled={busy}>{busy ? "Kaydediliyor…" : "Daireyi kaydet"}</button>
      </form>}

      <section className="panel apartment-list">
        <div className="list-heading"><div><p className="eyebrow">DAİRE KAYITLARI</p><h2>{apartments.length} daire</h2></div><button className="subtle-button" onClick={() => void load()}>Yenile</button></div>
        {loading ? <p className="muted">Daireler yükleniyor…</p> : apartments.length === 0 ? <div className="empty-state"><b>Henüz daire eklenmemiş.</b><span>İlk daire kaydını oluşturarak başlayın.</span></div> :
          <div className="apartment-rows">{apartments.map(apartment => {
            const currentPeople = apartment.people.filter(link => !link.validTo || link.validTo.slice(0, 10) >= today);
            return <article className="apartment-row" key={apartment.id}>
              <button className="apartment-summary" onClick={() => setExpanded(expanded === apartment.id ? null : apartment.id)} aria-expanded={expanded === apartment.id}>
                <span className="unit-badge">{apartment.unitNumber}</span>
                <span className="unit-info"><b>Daire {apartment.unitNumber}</b><small>{apartment.floorLabel || "Kat bilgisi yok"} · {currentPeople.length} aktif kişi</small></span>
                <span className={apartment.status === "ACTIVE" ? "state-active" : "state-inactive"}>{apartment.status === "ACTIVE" ? "Aktif" : "Pasif"}</span>
                <span className="expand-mark">{expanded === apartment.id ? "−" : "+"}</span>
              </button>
              {expanded === apartment.id && <div className="apartment-details">
                <div className="details-top"><b>Kişiler</b><div className="details-actions"><button type="button" className="text-button" onClick={() => void editApartment(apartment)}>Daireyi düzenle</button><a className="subtle-button" href={`/apartments/${apartment.id}/statement`}>Hesap ekstresi</a><button className="text-button" onClick={() => void toggleStatus(apartment)}>{apartment.status === "ACTIVE" ? "Daireyi pasife al" : "Daireyi aktifleştir"}</button></div></div>
                {currentPeople.length === 0 ? <p className="muted">Henüz malik veya sakin kaydı yok.</p> : <div className="people-list">{currentPeople.map(link => <div className="person-line" key={link.id}>
                  <span><b>{link.person.fullName}</b><small>{relationshipLabels[link.relationshipType]}{link.isPrimary ? " · Birincil kişi" : ""}{link.person.phone ? ` · ${link.person.phone}` : ""}</small></span>
                  <div className="details-actions"><button type="button" className="text-button" disabled={busy} onClick={() => void editPerson(link)}>Düzenle</button><button type="button" className="text-button danger-text" disabled={busy} onClick={() => void deletePerson(link)}>Sil</button></div>
                </div>)}</div>}
                <section className="person-form account-form">
                  <h3>Sakin giriş hesabı</h3>
                  {apartment.residentAccount ? <div className="person-line"><span><b>{apartment.residentAccount.user.username}</b><small>{apartment.residentAccount.user.status === "ACTIVE" ? "Hesap aktif" : "Hesap askıda"}</small></span><button type="button" className="text-button" onClick={() => void resetAccount(apartment.residentAccount!.id)}>Geçici parola üret</button></div> :
                    <form onSubmit={event => void createAccount(event, apartment)}>
                      <label>Kullanıcı adı<input value={accountUsername} onChange={e => setAccountUsername(e.target.value)} required minLength={3} maxLength={80} pattern="[A-Za-z0-9._-]+" placeholder={`daire${apartment.unitNumber}`} /></label>
                      <button className="primary-button small-button" disabled={busy}>Sakin hesabı oluştur</button>
                    </form>}
                </section>
                <form className="person-form" onSubmit={event => void addPerson(event, apartment.id)}>
                  <h3>Kişi ekle</h3>
                  <div className="form-grid">
                    <label>Ad soyad<input value={personForm.fullName} onChange={e => setPersonForm(v => ({ ...v, fullName: e.target.value }))} required minLength={2} maxLength={160} /></label>
                    <label>Telefon (isteğe bağlı)<input value={personForm.phone} onChange={e => setPersonForm(v => ({ ...v, phone: e.target.value }))} maxLength={40} /></label>
                    <label>İlişki<select value={personForm.relationshipType} onChange={e => setPersonForm(v => ({ ...v, relationshipType: e.target.value as "OWNER" | "RESIDENT" | "CONTACT" }))}><option value="RESIDENT">Sakin</option><option value="OWNER">Malik</option><option value="CONTACT">İrtibat</option></select></label>
                    <label>Başlangıç tarihi<input type="date" value={personForm.validFrom} onChange={e => setPersonForm(v => ({ ...v, validFrom: e.target.value }))} required /></label>
                  </div>
                  <label className="check-label"><input type="checkbox" checked={personForm.isPrimary} onChange={e => setPersonForm(v => ({ ...v, isPrimary: e.target.checked }))} /> Bu ilişkinin birincil kişisi</label>
                  <button className="primary-button small-button" disabled={busy}>{busy ? "Kaydediliyor…" : "Kişiyi ekle"}</button>
                </form>
              </div>}
            </article>;
          })}</div>}
      </section>
      <footer className="footer">Bu ekran yeni uygulamanın geliştirme ortamıdır. Eski AppSheet verileri kullanılmaz.</footer>
    </main>
  );
}
