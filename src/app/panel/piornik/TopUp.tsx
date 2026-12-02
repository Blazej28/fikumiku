"use client";
import { useState } from "react";

const count = (pln: number, price: number) => (price > 0 ? Math.floor(pln / price + 1e-9) : 0);

export default function TopUp({ options, min, ready, pricePerKredka }: { options: number[]; min: number; ready: boolean; pricePerKredka: number }) {
  const [own, setOwn] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function pay(amount: number) {
    setBusy(amount);
    setError("");
    try {
      const res = await fetch("/api/billing/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amount }) });
      const data: { url?: string; error?: string } = await res.json();
      if (res.ok && data.url) {
        window.location.href = data.url;
        return;
      }
      setError(data.error ?? "Nie udało się otworzyć płatności.");
    } catch {
      setError("Nie udało się. Spróbuj jeszcze raz.");
    }
    setBusy(null);
  }

  if (!ready) return <p className="rounded-2xl bg-sun/30 px-4 py-3 text-sm">Doładowania online uruchomimy wkrótce.</p>;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-3">
        {options.map((a) => (
          <button key={a} className="btn-primary flex-col !gap-0 text-lg" disabled={busy !== null} onClick={() => pay(a)}>
            {busy === a ? "Otwieram…" : <>🖍️ {count(a, pricePerKredka)} kredek<span className="text-xs font-bold opacity-80">{a} zł</span></>}
          </button>
        ))}
      </div>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const n = Math.round(Number(own));
          if (n >= min) pay(n);
          else setError(`Najmniejsze doładowanie to ${min} zł.`);
        }}
      >
        <input className="input w-32" inputMode="numeric" placeholder="inna kwota" value={own} onChange={(e) => setOwn(e.target.value.replace(/[^\d]/g, ""))} aria-label="Inna kwota w zł" />
        <span className="text-muted">zł</span>
        <button className="btn-soft" disabled={busy !== null || !own}>Kup {own ? `${count(Number(own), pricePerKredka)} kredek` : "kredki"}</button>
      </form>
      <p className="text-sm text-muted">Płacisz BLIK-iem, przelewem (Przelewy24) albo kartą na bezpiecznej stronie Stripe.</p>
      {error && <p className="text-sm font-bold text-berry">{error}</p>}
    </div>
  );
}
