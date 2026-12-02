"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

export interface PackCard {
  id: string;
  name: string;
  emoji: string;
  blurb: string;
  pages: number;
  when: string | null;
  days: number | null;
}

interface Reminder {
  id: string;
  pack_id: string;
  label: string;
  month: number | null;
  day: number | null;
  days_before: number;
}

const MONTHS = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"];
const inDays = (d: number) => (d === 0 ? "dziś" : d === 1 ? "jutro" : `za ${d} dni`);

export default function Packs({ occasions, education, remindersOn }: { occasions: PackCard[]; education: PackCard[]; remindersOn: boolean }) {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [kidName, setKidName] = useState("");
  const [bday, setBday] = useState("");

  useEffect(() => {
    if (!remindersOn) return;
    fetch("/api/reminders").then((r) => (r.ok ? r.json() : [])).then(setReminders).catch(() => undefined);
  }, [remindersOn]);

  async function add(body: Record<string, unknown>) {
    setBusy(String(body.pack_id));
    setError("");
    const res = await fetch("/api/reminders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    setBusy("");
    if (!res.ok) return setError(data.error);
    setReminders((rs) => [...rs.filter((r) => r.id !== data.id), data]);
    return true;
  }

  async function remove(id: string) {
    setReminders((rs) => rs.filter((r) => r.id !== id));
    await fetch(`/api/reminders?id=${id}`, { method: "DELETE" });
  }

  async function addBirthday(e: React.FormEvent) {
    e.preventDefault();
    const [, m, d] = bday.split("-").map(Number);
    if (await add({ pack_id: "urodziny", label: kidName, month: m, day: d })) {
      setKidName("");
      setBday("");
    }
  }

  const reminderFor = (id: string) => reminders.find((r) => r.pack_id === id && !r.label);
  const birthdays = reminders.filter((r) => r.pack_id === "urodziny" && r.label);

  return (
    <div className="grid gap-8">
      <div>
        <h1 className="text-3xl font-black">Okazje i pakiety</h1>
        <p className="mt-1 text-muted">Gotowe zestawy kolorowanek na święta i do nauki. Każdy możesz zmienić po swojemu przed rysowaniem.</p>
      </div>

      <section className="grid gap-4">
        <h2 className="text-xl font-black">📅 Kalendarz okazji</h2>
        {remindersOn && <p className="text-sm text-muted">Włącz 🔔, a 10 dni przed okazją przyślemy Ci maila z gotowym pakietem.</p>}
        {error && <p className="rounded-2xl bg-berry/10 px-4 py-3 font-bold text-berry">{error}</p>}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {occasions.map((p) => {
            const r = reminderFor(p.id);
            const soon = p.days !== null && p.days <= 21;
            return (
              <div key={p.id} className={`card grid gap-3 p-5 ${soon ? "border-orange" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="text-4xl">{p.emoji}</div>
                  {p.when && (
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${soon ? "bg-orange text-white" : "bg-cream"}`}>
                      {p.when} · {inDays(p.days!)}
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-lg font-black">{p.name}</p>
                  <p className="text-sm text-muted">{p.blurb}</p>
                </div>
                <div className="mt-auto flex flex-wrap items-center gap-2">
                  <Link href={`/panel/nowa?pakiet=${p.id}`} className="btn-primary">Zrób {p.pages} kolorowanek</Link>
                  {remindersOn && p.when && (
                    <button
                      type="button"
                      disabled={busy === p.id}
                      onClick={() => (r ? remove(r.id) : add({ pack_id: p.id }))}
                      className={`rounded-full border-2 px-3 py-2 text-sm font-bold ${r ? "border-grape bg-grape-soft text-grape" : "border-line"}`}
                      title={r ? "Wyłącz przypomnienie" : "Przypomnij mi mailem 10 dni wcześniej"}
                    >
                      {r ? "🔔 Przypomnę" : "🔕 Przypomnij"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {remindersOn && (
          <div className="card grid gap-3 p-5">
            <h3 className="text-lg font-black">🎂 Urodziny dzieci</h3>
            <p className="text-sm text-muted">Dodaj datę urodzin, a 10 dni wcześniej przypomnimy o kolorowankach na przyjęcie.</p>
            {birthdays.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {birthdays.map((b) => (
                  <li key={b.id} className="flex items-center gap-2 rounded-full bg-cream px-3 py-1 text-sm font-bold">
                    {b.label}, {b.day} {MONTHS[(b.month ?? 1) - 1]}
                    <button type="button" onClick={() => remove(b.id)} className="text-muted hover:text-berry" aria-label="Usuń">✕</button>
                  </li>
                ))}
              </ul>
            )}
            <form onSubmit={addBirthday} className="flex flex-wrap gap-2">
              <input className="input max-w-48" required value={kidName} onChange={(e) => setKidName(e.target.value)} placeholder="Imię dziecka" />
              <input className="input max-w-48" required type="date" value={bday} onChange={(e) => setBday(e.target.value)} />
              <button className="btn-soft" disabled={busy === "urodziny"}>Dodaj</button>
            </form>
          </div>
        )}
      </section>

      <section className="grid gap-4">
        <div>
          <h2 className="text-xl font-black">🏫 Do nauki: dom, przedszkole, szkoła</h2>
          <p className="text-sm text-muted">Literki, cyferki i angielskie słówka. Nauczycielki mogą wydrukować pakiet dla całej grupy.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {education.map((p) => (
            <div key={p.id} className="card grid gap-3 p-5">
              <div className="text-4xl">{p.emoji}</div>
              <div>
                <p className="text-lg font-black">{p.name}</p>
                <p className="text-sm text-muted">{p.blurb}</p>
              </div>
              <Link href={`/panel/nowa?pakiet=${p.id}`} className="btn-primary mt-auto justify-self-start">Zrób {p.pages} kolorowanek</Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
