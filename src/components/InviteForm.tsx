"use client";
import { useState } from "react";

export default function InviteForm({ title = "Zaproś mamę", text = "Konto założy się samo. Mama dostanie maila z linkiem, kliknie go i ustawi swoje hasło." }: { title?: string; text?: string }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/invite", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, name }) });
      const data: { error?: string } = await res.json();
      if (res.ok) {
        setMsg({ ok: true, text: `Zaproszenie wysłane na ${email}.` });
        setEmail("");
        setName("");
      } else setMsg({ ok: false, text: data.error ?? "Nie udało się." });
    } catch {
      setMsg({ ok: false, text: "Nie udało się. Spróbuj jeszcze raz." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card grid gap-3 p-5">
      <h2 className="text-lg font-black">{title}</h2>
      <p className="text-sm text-muted">{text}</p>
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <input className="input" type="email" required placeholder="e-mail mamy" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="E-mail" />
        <input className="input" placeholder="imię (opcjonalnie)" value={name} onChange={(e) => setName(e.target.value)} aria-label="Imię" />
        <button className="btn-primary" disabled={busy}>{busy ? "Wysyłam…" : "Wyślij zaproszenie"}</button>
      </div>
      {msg && <p className={`text-sm font-bold ${msg.ok ? "text-mint" : "text-berry"}`}>{msg.text}</p>}
    </form>
  );
}
