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

export default function Wallets({ wallets }: { wallets: AdminWallet[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");

  async function call(body: object) {
    const res = await fetch("/api/admin/billing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) alert(((await res.json()) as { error?: string }).error ?? "Nie udało się.");
    router.refresh();
  }

  async function adjust(w: AdminWallet) {
    const v = prompt(`Ile zł dodać do portfela ${w.email}? (ujemna kwota odejmuje)`, "5");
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
    <div className="card overflow-hidden">
      <h2 className="px-5 pt-5 text-lg font-black">Portfele mam</h2>
      <p className="px-5 text-sm text-muted">Portfel zakłada się, gdy mama pierwszy raz coś narysuje albo wejdzie w Portfel.</p>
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
                  <td className={`whitespace-nowrap px-3 py-2 text-right font-bold ${w.balance_pln <= 0 ? "text-berry" : ""}`}>{zl(w.balance_pln)}</td>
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
  );
}
