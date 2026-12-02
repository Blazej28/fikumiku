"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FORMATS, type Kid, type PageFormat } from "@/lib/types";

const IDEAS = ["Smok, który bał się ciemności", "Wyprawa na Księżyc", "Kotek szuka przyjaciela", "Urodziny w lesie", "Podwodne królestwo", "Pierwszy dzień w przedszkolu"];

export default function StoryForm({ kids, initialKid }: { kids: Kid[]; initialKid?: string }) {
  const router = useRouter();
  const [kidId, setKidId] = useState(kids.find((k) => k.id === initialKid)?.id ?? kids[0]?.id ?? "");
  const [theme, setTheme] = useState("");
  const [pages, setPages] = useState(6);
  const [starKid, setStarKid] = useState(true);
  const [format, setFormat] = useState<PageFormat>("a4");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const kid = kids.find((k) => k.id === kidId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/stories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme, pages, kid_id: kidId || null, star_kid: starKid && Boolean(kid), format }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBusy(false);
      return setError(data.error);
    }
    router.push(`/panel/projekty/${data.project.id}?start=1`);
  }

  return (
    <form onSubmit={submit} className="grid max-w-3xl gap-5">
      <div>
        <h1 className="text-3xl font-black">📖 Bajka z kolorowankami</h1>
        <p className="text-muted">Fiku pisze krótką bajkę, a każda strona dostaje obrazek do pokolorowania. W PDF tekst jest pod obrazkiem, więc można czytać i kolorować.</p>
      </div>
      <section className="card grid gap-4 p-6">
        <div>
          <label className="label" htmlFor="stheme">O czym ma być bajka?</label>
          <textarea id="stheme" required className="input min-h-20" value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="np. Smok, który chciał nauczyć się latać" />
          <div className="mt-2 flex flex-wrap gap-2">
            {IDEAS.map((i) => (
              <button type="button" key={i} onClick={() => setTheme(i)} className="rounded-full bg-cream px-3 py-1 text-sm hover:bg-grape-soft">{i}</button>
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="skid">Dla kogo?</label>
            <select id="skid" className="input" value={kidId} onChange={(e) => setKidId(e.target.value)}>
              <option value="">Bez profilu dziecka</option>
              {kids.map((k) => <option key={k.id} value={k.id}>{k.avatar} {k.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="spages">Liczba stron: {pages}</label>
            <input id="spages" type="range" min={3} max={10} value={pages} onChange={(e) => setPages(Number(e.target.value))} className="mt-3 w-full accent-grape" />
          </div>
          <div>
            <label className="label" htmlFor="sformat">Format</label>
            <select id="sformat" className="input" value={format} onChange={(e) => setFormat(e.target.value as PageFormat)}>
              {FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
          </div>
        </div>
        {kid && (
          <label className="flex items-center gap-3 rounded-2xl bg-cream p-3 font-bold">
            <input type="checkbox" className="h-5 w-5 accent-grape" checked={starKid} onChange={(e) => setStarKid(e.target.checked)} />
            {kid.name} jest bohaterem bajki
          </label>
        )}
        <p className="text-sm text-muted">Koszt jak za {pages} kolorowanek. Po napisaniu bajki możesz poprawić tekst każdej strony.</p>
        {error && <p className="text-sm font-bold text-berry">{error}</p>}
        <button className="btn-primary justify-self-start" disabled={busy}>{busy ? "Fiku pisze bajkę…" : "✨ Napisz bajkę i narysuj"}</button>
      </section>
    </form>
  );
}
