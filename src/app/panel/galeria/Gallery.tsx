"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Kid } from "@/lib/types";

export interface Item {
  id: string;
  kid_id: string | null;
  image_path: string;
  caption: string;
  taken_on: string;
  /** Coloured on screen in kid mode (fk_artworks), not a photo of a paper page. */
  screen?: boolean;
  version?: string;
}

const MONTHS = ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"];
const works = (n: number) => (n === 1 ? "praca" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "prace" : "prac");
const today = () => new Date().toISOString().slice(0, 10);

export default function Gallery({ kids, enabled, screen = [] }: { kids: Kid[]; enabled: boolean; screen?: Item[] }) {
  const [items, setItems] = useState<Item[]>(screen);
  const [loaded, setLoaded] = useState(false);
  const [kidFilter, setKidFilter] = useState("");
  const [year, setYear] = useState(new Date().getFullYear());
  const [kidId, setKidId] = useState(kids.length === 1 ? kids[0].id : "");
  const [caption, setCaption] = useState("");
  const [takenOn, setTakenOn] = useState(today());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!enabled) return;
    fetch("/api/gallery")
      .then(async (r) => (r.ok ? r.json() : Promise.reject((await r.json()).error)))
      .then((photos: Item[]) => setItems([...photos, ...screen].sort((a, b) => b.taken_on.localeCompare(a.taken_on))))
      .catch((e) => setError(String(e)))
      .finally(() => setLoaded(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  const years = useMemo(() => {
    const ys = new Set(items.map((i) => Number(i.taken_on.slice(0, 4))));
    ys.add(new Date().getFullYear());
    return [...ys].sort((a, b) => b - a);
  }, [items]);

  const shown = items.filter((i) => i.taken_on.startsWith(String(year)) && (!kidFilter || i.kid_id === kidFilter));
  const byMonth = MONTHS.map((name, m) => ({ name, list: shown.filter((i) => Number(i.taken_on.slice(5, 7)) === m + 1) }))
    .filter((g) => g.list.length)
    .reverse();
  const kidOf = (id: string | null) => kids.find((k) => k.id === id);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    const files = fileRef.current?.files;
    if (!files?.length) return setError("Wybierz zdjęcie pokolorowanej strony.");
    setBusy(true);
    setError("");
    const fd = new FormData();
    [...files].forEach((f) => fd.append("photos", f));
    fd.append("caption", caption);
    fd.append("taken_on", takenOn);
    if (kidId) fd.append("kid_id", kidId);
    const res = await fetch("/api/gallery", { method: "POST", body: fd });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error);
    setItems((xs) => [...data, ...xs].sort((a, b) => b.taken_on.localeCompare(a.taken_on)));
    setCaption("");
    if (fileRef.current) fileRef.current.value = "";
    setYear(Number(takenOn.slice(0, 4)));
  }

  async function rename(it: Item) {
    const c = window.prompt("Podpis pod pracą", it.caption);
    if (c === null) return;
    setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, caption: c } : x)));
    await fetch(`/api/gallery/${it.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ caption: c }) });
  }

  async function remove(it: Item) {
    if (!window.confirm(it.screen ? "Usunąć tę pracę z galerii?" : "Usunąć to zdjęcie z galerii?")) return;
    setItems((xs) => xs.filter((x) => x.id !== it.id));
    await fetch(it.screen ? `/api/artworks/${it.id}` : `/api/gallery/${it.id}`, { method: "DELETE" });
  }

  if (!enabled) {
    return (
      <div className="grid gap-4">
        <h1 className="text-3xl font-black">Galeria prac</h1>
        <p className="card p-5 text-muted">Galeria działa na fikumiku.studio, gdzie zdjęcia zapisują się w bazie.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-3xl font-black">Galeria prac 🖼️</h1>
        <p className="mt-1 text-muted">Zrób telefonem zdjęcie pokolorowanej strony. Prace pokolorowane palcem na tablecie (🖍️ „Koloruj tutaj” w trybie dziecka) trafiają tu same. Na koniec roku pobierzesz z nich album w PDF do druku.</p>
      </div>

      <form onSubmit={upload} className="card grid gap-4 p-5">
        <h2 className="text-lg font-black">📷 Dodaj pokolorowaną pracę</h2>
        <input ref={fileRef} type="file" accept="image/*" multiple className="input" />
        <div className="grid gap-3 sm:grid-cols-3">
          <select className="input" value={kidId} onChange={(e) => setKidId(e.target.value)} aria-label="Czyja praca">
            <option value="">— czyja praca? —</option>
            {kids.map((k) => <option key={k.id} value={k.id}>{k.avatar} {k.name}</option>)}
          </select>
          <input className="input" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Podpis, np. Dinozaur na wakacjach" maxLength={80} />
          <input className="input" type="date" value={takenOn} max={today()} onChange={(e) => setTakenOn(e.target.value)} aria-label="Data" />
        </div>
        {error && <p className="rounded-2xl bg-berry/10 px-4 py-3 font-bold text-berry">{error}</p>}
        <button className="btn-primary justify-self-start" disabled={busy}>{busy ? "Zapisuję…" : "Dodaj do galerii"}</button>
      </form>

      <div className="flex flex-wrap items-center gap-3">
        <select className="input max-w-36" value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="Rok">
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        {kids.length > 1 && (
          <select className="input max-w-48" value={kidFilter} onChange={(e) => setKidFilter(e.target.value)} aria-label="Dziecko">
            <option value="">Wszystkie dzieci</option>
            {kids.map((k) => <option key={k.id} value={k.id}>{k.avatar} {k.name}</option>)}
          </select>
        )}
        {shown.length > 0 && (
          <a href={`/api/gallery/album?year=${year}${kidFilter ? `&kid=${kidFilter}` : ""}`} className="btn-primary">
            ⬇ Album {year} w PDF ({shown.length} {works(shown.length)})
          </a>
        )}
      </div>

      {loaded && shown.length === 0 && <p className="text-muted">W {year} roku nie ma jeszcze zdjęć. Dodaj pierwszą pokolorowaną pracę!</p>}

      {byMonth.map((g) => (
        <section key={g.name} className="grid gap-3">
          <h2 className="text-xl font-black">{g.name}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {g.list.map((it) => {
              const kid = kidOf(it.kid_id);
              const v = it.version ? `&v=${encodeURIComponent(it.version)}` : "";
              return (
                <figure key={it.id} className="card overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/files/${it.image_path}?w=600${v}`} alt={it.caption || "Pokolorowana praca"} className={`aspect-[3/4] w-full bg-cream ${it.screen ? "bg-white object-contain" : "object-cover"}`} loading="lazy" />
                  <figcaption className="grid gap-1 p-3 text-sm">
                    <span className="font-bold">{it.caption || "Bez podpisu"}</span>
                    <span className="text-muted">{it.screen ? "🖍️ z ekranu · " : ""}{kid ? `${kid.avatar} ${kid.name} · ` : ""}{it.taken_on.split("-").reverse().join(".")}</span>
                    <span className="flex gap-3 text-xs font-bold text-grape">
                      {it.screen ? (
                        <a href={`/dziecko/${it.kid_id}/koloruj?praca=${it.id}`}>🖍️ Dokończ</a>
                      ) : (
                        <button type="button" onClick={() => rename(it)}>✎ Podpis</button>
                      )}
                      <a href={`/api/files/${it.image_path}?download=1${v}`}>Pobierz</a>
                      <button type="button" onClick={() => remove(it)} className="text-berry">Usuń</button>
                    </span>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
