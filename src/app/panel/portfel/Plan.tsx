"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

interface Sub { status: string; cancel_at_period_end: boolean; current_period_end: string | null; pages: number | null; price_pln: number | null }

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "long", timeZone: "Europe/Warsaw" }) : "");

export default function Plan({ price, pages, worth, sub, ready }: { price: number; pages: number; worth: number; sub: Sub | null; ready: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = sub && sub.status !== "canceled";

  async function call(method: "POST" | "PATCH", body?: object) {
    setBusy(true);
    setError("");
    const res = await fetch("/api/billing/subscription", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error);
    if (data.url) location.href = data.url;
    else router.refresh();
  }

  return (
    <div className="card grid gap-3 p-6">
      <h2 className="text-lg font-black">📅 Abonament</h2>
      {active ? (
        <>
          <p>
            Masz abonament: <b>{sub.pages ?? pages} kolorowanek miesięcznie</b> za {sub.price_pln ?? price} zł.{" "}
            {sub.status === "past_due" && <b className="text-berry">Ostatnia płatność się nie udała, Stripe spróbuje ponownie.</b>}
          </p>
          <p className="text-sm text-muted">
            {sub.cancel_at_period_end
              ? `Abonament kończy się ${day(sub.current_period_end)}. Kredki z portfela zostają.`
              : `Następne odnowienie ${day(sub.current_period_end)}. Niewykorzystane kredki przechodzą na kolejny miesiąc.`}
          </p>
          <button className="btn-soft justify-self-start" disabled={busy} onClick={() => call("PATCH", { cancel: !sub.cancel_at_period_end })}>
            {sub.cancel_at_period_end ? "Wznów abonament" : "Zrezygnuj z końcem miesiąca"}
          </button>
        </>
      ) : (
        <>
          <p>
            <b className="text-2xl">{price} zł</b> miesięcznie za <b>{pages} kolorowanek</b>{" "}
            {worth > price && <span className="rounded-full bg-mint-soft px-2 py-0.5 text-sm font-bold">taniej o {Math.round((1 - price / worth) * 100)}%</span>}
          </p>
          <p className="text-sm text-muted">Co miesiąc kredki same trafiają do portfela, a niewykorzystane przechodzą dalej. Zrezygnować można w każdej chwili, jednym kliknięciem.</p>
          {ready ? (
            <button className="btn-primary justify-self-start" disabled={busy} onClick={() => call("POST")}>{busy ? "Przechodzę do płatności…" : "Wybieram abonament"}</button>
          ) : (
            <p className="text-sm font-bold text-grape">Już wkrótce, razem z płatnościami online.</p>
          )}
        </>
      )}
      {error && <p className="rounded-2xl bg-berry/10 px-4 py-2 text-sm font-bold text-berry">{error}</p>}
    </div>
  );
}
