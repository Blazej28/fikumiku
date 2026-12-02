"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

interface Bought { code: string; amount_pln: number; recipient_email: string; status: string; created_at: string }

const STATUS: Record<string, string> = { pending: "czeka na płatność", paid: "wysłany", redeemed: "wykorzystany ✓" };

export function Referral({ link, bonus, rewarded }: { link: string; bonus: number; rewarded: number }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Skopiuj link:", link);
    }
  }
  const share = typeof navigator !== "undefined" && "share" in navigator;
  return (
    <div className="card grid gap-3 p-6">
      <h2 className="text-lg font-black">💌 Poleć Fikumiku znajomej mamie</h2>
      <p className="text-sm text-muted">
        Wyślij jej swój link. Kiedy założy konto i pierwszy raz doładuje piórnik, <b className="text-ink">obie dostaniecie po {bonus} kredek</b>.
        {rewarded > 0 && <> Do tej pory poleciłaś {rewarded} {rewarded === 1 ? "mamę" : "mamy"}. Dziękujemy!</>}
      </p>
      <div className="flex flex-wrap gap-2">
        <input readOnly value={link} className="input min-w-0 flex-1 text-sm" onFocus={(e) => e.target.select()} />
        <button type="button" onClick={copy} className="btn-soft">{copied ? "Skopiowane ✓" : "Kopiuj link"}</button>
        {share && (
          <button type="button" className="btn-primary" onClick={() => navigator.share({ title: "Fikumiku", text: "Kolorowanki, które rysuje Fiku z wyobraźni dziecka. Załóż konto z mojego linku, a obie dostaniemy bonus:", url: link }).catch(() => undefined)}>
            Udostępnij
          </button>
        )}
      </div>
      <p className="text-xs text-muted">Możesz też zaprosić mamę mailem na pulpicie: bonus działa tak samo.</p>
    </div>
  );
}

export function Vouchers({ canBuy, bought, initialCode }: { canBuy: boolean; bought: Bought[]; initialCode: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [redeemMsg, setRedeemMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [amount, setAmount] = useState(50);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function redeem(e: React.FormEvent) {
    e.preventDefault();
    setRedeemMsg(null);
    const res = await fetch("/api/vouchers/redeem", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
    const data = await res.json();
    if (!res.ok) return setRedeemMsg({ ok: false, text: data.error });
    setRedeemMsg({ ok: true, text: `Bon dodany: +${data.amount} kredek w piórniku 🎉` });
    setCode("");
    router.refresh();
  }

  async function buy(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/vouchers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amount, email, name, message }) });
    const data = await res.json();
    if (!res.ok) {
      setBusy(false);
      return setError(data.error);
    }
    location.href = data.url;
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <form onSubmit={redeem} className="card grid content-start gap-3 p-6">
        <h2 className="text-lg font-black">🎟️ Masz bon?</h2>
        <p className="text-sm text-muted">Wpisz kod z maila, a kredki trafią do Twojego piórnika.</p>
        <input className="input font-bold uppercase tracking-wider" value={code} onChange={(e) => setCode(e.target.value)} placeholder="FIKU-XXXX-XXXX" required />
        {redeemMsg && <p className={`rounded-2xl px-4 py-2 text-sm font-bold ${redeemMsg.ok ? "bg-mint-soft" : "bg-berry/10 text-berry"}`}>{redeemMsg.text}</p>}
        <button className="btn-soft justify-self-start">Odbierz bon</button>
      </form>

      <form onSubmit={buy} className="card grid content-start gap-3 p-6">
        <h2 className="text-lg font-black">🎁 Podaruj bon</h2>
        <p className="text-sm text-muted">Prezent dla innej mamy, siostry albo chrześniaka. Wyślemy kod mailem.</p>
        {canBuy ? (
          <>
            <div className="flex flex-wrap gap-2">
              {[20, 50, 100].map((a) => (
                <button type="button" key={a} onClick={() => setAmount(a)} className={`rounded-full border-2 px-4 py-1.5 font-bold ${amount === a ? "border-grape bg-grape-soft text-grape" : "border-line"}`}>{a} zł</button>
              ))}
            </div>
            <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail obdarowanej osoby" />
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jej imię (opcjonalnie)" maxLength={60} />
            <textarea className="input min-h-20" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Życzenia (opcjonalnie)" maxLength={300} />
            {error && <p className="rounded-2xl bg-berry/10 px-4 py-2 text-sm font-bold text-berry">{error}</p>}
            <button className="btn-primary justify-self-start" disabled={busy}>{busy ? "Przechodzę do płatności…" : `Kup bon za ${amount} zł`}</button>
          </>
        ) : (
          <p className="text-sm font-bold text-grape">Już wkrótce, razem z płatnościami online.</p>
        )}
        {bought.length > 0 && (
          <ul className="grid gap-1 border-t border-line pt-3 text-sm">
            {bought.map((v) => (
              <li key={v.code} className="flex flex-wrap justify-between gap-2">
                <span><b>{v.code}</b> · {Number(v.amount_pln)} zł → {v.recipient_email}</span>
                <span className="text-muted">{STATUS[v.status] ?? v.status}</span>
              </li>
            ))}
          </ul>
        )}
      </form>
    </div>
  );
}
