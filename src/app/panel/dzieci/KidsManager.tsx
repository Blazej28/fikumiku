"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AGE_GROUPS, type AgeGroup, type Kid } from "@/lib/types";
import HeroEditor from "./HeroEditor";

const AVATARS = ["🦄", "🦖", "🐱", "🐶", "🦊", "🐼", "🐸", "🚀", "🧚", "🦁", "🐙", "🌈"];
const COLORS = ["#ffb703", "#ff8a3d", "#ef476f", "#7c5cff", "#2ec4b6", "#3a86ff", "#8ac926"];

type Draft = { name: string; age_group: AgeGroup; avatar: string; color: string; daily_limit: number };
const empty: Draft = { name: "", age_group: "przedszkolak", avatar: "🦄", color: "#ffb703", daily_limit: 10 };

export default function KidsManager({ initial }: { initial: Kid[] }) {
  const router = useRouter();
  const [kids, setKids] = useState(initial);
  const [editing, setEditing] = useState<string | "new" | null>(initial.length ? null : "new");
  const [draft, setDraft] = useState<Draft>(empty);
  const [error, setError] = useState("");

  function start(kid?: Kid) {
    setError("");
    setEditing(kid?.id ?? "new");
    setDraft(kid ? { name: kid.name, age_group: kid.age_group, avatar: kid.avatar, color: kid.color, daily_limit: kid.daily_limit } : empty);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const isNew = editing === "new";
    const res = await fetch(isNew ? "/api/kids" : `/api/kids/${editing}`, {
      method: isNew ? "POST" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error);
    setKids(isNew ? [...kids, data] : kids.map((k) => (k.id === editing ? { ...k, ...draft } : k)));
    setEditing(null);
    router.refresh();
  }

  async function remove(kid: Kid) {
    if (!window.confirm(`Usunąć profil ${kid.name}? Kolorowanki zostaną w projektach, a prace pokolorowane na ekranie zostaną usunięte.`)) return;
    await fetch(`/api/kids/${kid.id}`, { method: "DELETE" });
    setKids(kids.filter((k) => k.id !== kid.id));
    router.refresh();
  }

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kids.map((k) => (
          <div key={k.id} className="card p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-14 w-14 place-items-center rounded-2xl text-3xl" style={{ background: k.color + "40" }}>{k.avatar}</span>
              <div>
                <p className="text-xl font-black">{k.name}</p>
                <p className="text-sm text-muted">{AGE_GROUPS.find((a) => a.id === k.age_group)?.label} · do {k.daily_limit} dziennie</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/dziecko/${k.id}`} className="btn-primary px-4 py-2 text-sm">🎙️ Rysuj z Fiku</Link>
              <button onClick={() => start(k)} className="btn-soft px-4 py-2 text-sm">Edytuj</button>
              <button onClick={() => remove(k)} className="px-2 text-sm text-muted underline">Usuń</button>
            </div>
            <HeroEditor kid={k} onChange={(h) => setKids((list) => list.map((x) => (x.id === k.id ? { ...x, ...h } : x)))} />
          </div>
        ))}
        {editing === null && (
          <button onClick={() => start()} className="card grid min-h-32 place-items-center border-dashed p-5 font-bold text-muted hover:text-grape">+ Dodaj dziecko</button>
        )}
      </div>

      {editing !== null && (
        <form onSubmit={save} className="card grid max-w-xl gap-4 p-6">
          <h2 className="text-xl font-black">{editing === "new" ? "Nowy profil" : "Edytuj profil"}</h2>
          <div>
            <label className="label" htmlFor="kname">Imię</label>
            <input id="kname" className="input" required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="np. Zosia" />
          </div>
          <div>
            <label className="label" htmlFor="kage">Wiek</label>
            <select id="kage" className="input" value={draft.age_group} onChange={(e) => setDraft({ ...draft, age_group: e.target.value as AgeGroup })}>
              {AGE_GROUPS.filter((a) => a.id !== "dorosly").map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
          </div>
          <div>
            <span className="label">Obrazek</span>
            <div className="flex flex-wrap gap-2">
              {AVATARS.map((a) => (
                <button type="button" key={a} onClick={() => setDraft({ ...draft, avatar: a })} className={`h-11 w-11 rounded-xl text-2xl ${draft.avatar === a ? "bg-grape-soft ring-2 ring-grape" : "bg-cream"}`}>{a}</button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Kolor</span>
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button type="button" key={c} aria-label={c} onClick={() => setDraft({ ...draft, color: c })} className={`h-9 w-9 rounded-full ${draft.color === c ? "ring-4 ring-ink/30" : ""}`} style={{ background: c }} />
              ))}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="klimit">Ile kolorowanek dziennie może narysować? ({draft.daily_limit})</label>
            <input id="klimit" type="range" min={1} max={30} value={draft.daily_limit} onChange={(e) => setDraft({ ...draft, daily_limit: Number(e.target.value) })} className="w-full accent-grape" />
          </div>
          {error && <p className="text-sm font-bold text-berry">{error}</p>}
          <div className="flex gap-2">
            <button className="btn-primary">Zapisz</button>
            {kids.length > 0 && <button type="button" onClick={() => setEditing(null)} className="btn-soft">Anuluj</button>}
          </div>
        </form>
      )}
    </div>
  );
}
