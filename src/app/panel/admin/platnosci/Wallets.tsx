"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export interface AdminWallet {
  user_id: string;
  email: string;
  balance_pln: number;
  free: boolean;
  topups_pln: number;
  charges_pln: number;
  cost_usd: number;
}

const zl = (v: number) => `${v.toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} zł`;

export default function Wallets({ wallets, usdPln, pagePrice }: { wallets: AdminWallet[]; usdPln: number; pagePrice: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [gEmail, setGEmail] = useState("");
  const [gAmount, setGAmount] = useState("10");
  const [gCur, setGCur] = useState<"usd" | "pln">("usd");
  const [gMsg, setGMsg] = useState("");
  const gPln = (Number(gAmount.replace(",", ".")) || 0) * (gCur === "usd" ? usdPln : 1);
  const gPages = pagePrice > 0 ? Math.floor(gPln / pagePrice) : 0;

  async function grant(e: React.FormEvent) {
    e.preventDefault();
    setBusy("grant");
    setGMsg("");
    const res = await fetch("/api/admin/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "grant", email: gEmail, amount_pln: gPln.toFixed(2), note: `Prezent od Fikumiku (${gPages} kredek)` }),
    });
    const data: { error?: string } = await res.json();
    setBusy("");
    setGMsg(res.ok ? `Dodane: ${zl(gPln)} (${gPages} kredek) dla ${gEmail}.` : data.error ?? "Nie udało się.");
    if (res.ok) {
      setGEmail("");
      router.refresh();
    }
  }

  async function call(body: object) {
    const res = await fetch("/api/admin/billing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) alert(((await res.json()) as { error?: string }).error ?? "Nie udało się.");
    router.refresh();
  }

  async function adjust(w: AdminWallet) {
    const v = prompt(`Ile zł dodać do piórnika ${w.email}? (ujemna kwota odejmuje)`, "5");
    if (!v) return;
    const note = prompt("Opis dla mamy", "Prezent od Fikumiku") ?? "Korekta";
    setBusy(w.user_id);
    await call({ action: "adjust", user_id: w.user_id, amount: v.replace(",", "."), note });
    setBusy("");
  }

  async function toggleFree(w: AdminWallet) {
    setBusy(w.user_id);
    await call({ action: "free", user_id: w.user_id, free: !w.free });
    setBusy("");
  }

  return (
    <>
    <form onSubmit={grant} className="card grid gap-3 p-5">
      <h2 className="text-lg font-black">Daj kredki w prezencie</h2>
      <p className="text-sm text-muted">Mama musi mieć konto (jeśli nie ma, najpierw ją zaproś na stronie Koszty AI). Kwota w dolarach liczy się po kursie z cennika.</p>
      <div className="grid gap-3 sm:grid-cols-[1fr_120px_100px_auto]">
        <input className="input" type="email" required placeholder="e-mail mamy" value={gEmail} onChange={(e) => setGEmail(e.target.value)} aria-label="E-mail" />
        <input className="input" inputMode="decimal" value={gAmount} onChange={(e) => setGAmount(e.target.value)} aria-label="Kwota" />
        <select className="input" value={gCur} onChange={(e) => setGCur(e.target.value as "usd" | "pln")} aria-label="Waluta">
          <option value="usd">$</option>
          <option value="pln">zł</option>
        </select>
        <button className="btn-primary" disabled={busy === "grant" || gPln <= 0}>Dodaj</button>
      </div>
      <p className="text-sm">= <b>{zl(gPln)}</b> = <b>{gPages} kredek</b> (kolorowanek)</p>
      {gMsg && <p className="text-sm font-bold">{gMsg}</p>}
    </form>
    <div className="card overflow-hidden">
      <h2 className="px-5 pt-5 text-lg font-black">Piórniki mam</h2>
      <p className="px-5 text-sm text-muted">Piórnik zakłada się, gdy mama pierwszy raz coś narysuje albo wejdzie w Piórnik.</p>
      {wallets.length === 0 ? (
        <p className="p-5 text-muted">Jeszcze nic.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="mt-3 w-full text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="px-5 py-2">Konto</th>
                <th className="px-3 py-2 text-right">Saldo</th>
                <th className="px-3 py-2 text-right">Wpłaty</th>
                <th className="px-3 py-2 text-right">Pobrane</th>
                <th className="px-3 py-2 text-right">Koszt AI</th>
                <th className="px-5 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {wallets.map((w) => (
                <tr key={w.user_id} className="border-t border-line">
                  <td className="px-5 py-2 font-bold">
                    {w.email} {w.free && <span className="rounded-full bg-mint-soft px-2 text-xs">bez opłat</span>}
                  </td>
                  <td className={`whitespace-nowrap px-3 py-2 text-right font-bold ${w.balance_pln <= 0 ? "text-berry" : ""}`}>
                    {zl(w.balance_pln)} <span className="font-normal text-muted">· {pagePrice > 0 ? Math.max(0, Math.floor(w.balance_pln / pagePrice)) : 0} kr.</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">{zl(w.topups_pln)}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">{zl(w.charges_pln)}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right text-muted">${w.cost_usd.toFixed(3)}</td>
                  <td className="whitespace-nowrap px-5 py-2 text-right">
                    <button className="underline" disabled={busy === w.user_id} onClick={() => adjust(w)}>± saldo</button>
                    {" · "}
                    <button className="underline" disabled={busy === w.user_id} onClick={() => toggleFree(w)}>
                      {w.free ? "włącz opłaty" : "bez opłat"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
    </>
  );
}
