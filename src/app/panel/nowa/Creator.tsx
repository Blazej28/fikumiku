"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { STYLES, defaultStyleFor } from "@/lib/styles";
import { AGE_GROUPS, FORMATS, type AgeGroup, type Kid, type PageFormat } from "@/lib/types";
import type { Pack } from "@/lib/packs";

const IDEAS = ["Dinozaury na wakacjach", "Kotki w kosmosie", "Zimowa wioska Mikołaja", "Syrenki i podwodny zamek", "Pojazdy na budowie", "Leśne zwierzątka"];

export default function Creator({ kids, initialStyle, initialKid, pack, pricePerPage = null }: { kids: Kid[]; initialStyle?: string; initialKid?: string; pack?: Pack | null; pricePerPage?: number | null }) {
  const router = useRouter();
  const startKid = kids.find((k) => k.id === initialKid);
  const [kidId, setKidId] = useState(startKid?.id ?? "");
  const [title, setTitle] = useState(pack?.title ?? "");
  const [theme, setTheme] = useState(pack?.theme ?? "");
  const [age, setAge] = useState<AgeGroup>(startKid?.age_group ?? pack?.age ?? "przedszkolak");
  const [styleId, setStyleId] = useState(initialStyle ?? pack?.styleId ?? defaultStyleFor(startKid?.age_group ?? "przedszkolak").id);
  const [audience, setAudience] = useState<"wszystkie" | "dzieci" | "dorośli">("wszystkie");
  const [format, setFormat] = useState<PageFormat>("a4");
  const [count, setCount] = useState(pack ? pack.pages.length : 5);
  const [titlePage, setTitlePage] = useState(true);
  const [blankBacks, setBlankBacks] = useState(false);
  const [border, setBorder] = useState(0);
  const [instructions, setInstructions] = useState("");
  const [nameOn, setNameOn] = useState(false);
  const [asHero, setAsHero] = useState(true);
  const [nameText, setNameText] = useState(startKid?.name ?? "");
  const [ownScenes, setOwnScenes] = useState(Boolean(pack));
  const [scenes, setScenes] = useState<string[]>(pack ? pack.pages.map((x) => x.pl) : []);
  // English scenes from the pack; a page the mom rewrites gets translated again.
  const [scenesEn, setScenesEn] = useState<string[]>(pack ? pack.pages.map((x) => x.en) : []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const styles = useMemo(
    () => STYLES.filter((s) => audience === "wszystkie" || s.audience === audience || s.audience === "wszyscy"),
    [audience],
  );

  function pickKid(id: string) {
    setKidId(id);
    const kid = kids.find((k) => k.id === id);
    if (kid) {
      setNameText(kid.name);
      setAge(kid.age_group);
      setStyleId(defaultStyleFor(kid.age_group).id);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title, theme, age_group: age, style_id: styleId, format, page_count: count,
        title_page: titlePage, blank_backs: blankBacks, border, instructions,
        name_on_page: nameOn ? nameText : "",
        kid_hero: asHero,
        kid_id: kidId || null, scenes: ownScenes ? scenes.slice(0, count) : [],
        scenes_en: ownScenes ? scenesEn.slice(0, count) : [], allow_text: Boolean(pack?.allowText),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBusy(false);
      return setError(data.error);
    }
    router.push(`/panel/projekty/${data.id}?start=1`);
  }

  const section = "card grid gap-4 p-6";
  const num = (n: number) => <span className="grid h-8 w-8 place-items-center rounded-full bg-grape text-sm font-black text-white">{n}</span>;

  return (
    <form onSubmit={submit} className="grid max-w-4xl gap-5">
      <h1 className="text-3xl font-black">Nowa kolorowanka</h1>
      {pack && (
        <p className="card flex items-center gap-3 p-4 text-sm">
          <span className="text-3xl">{pack.emoji}</span>
          <span>Gotowy pakiet <b>{pack.name}</b>: {pack.pages.length} stron już opisanych. Możesz zmienić styl, wiek, format albo dowolną stronę.</span>
        </p>
      )}

      <section className={section}>
        <h2 className="flex items-center gap-3 text-xl font-black">{num(1)} O czym i dla kogo?</h2>
        <div>
          <label className="label" htmlFor="theme">Temat</label>
          <textarea id="theme" required className="input min-h-24" value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="np. Dinozaury, które jadą na wakacje nad morze" />
          <div className="mt-2 flex flex-wrap gap-2">
            {IDEAS.map((i) => (
              <button type="button" key={i} onClick={() => setTheme(i)} className="rounded-full bg-cream px-3 py-1 text-sm hover:bg-grape-soft">{i}</button>
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="title">Tytuł (opcjonalnie)</label>
            <input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="np. Wakacje Dinozaurów" />
          </div>
          <div>
            <label className="label" htmlFor="kid">Dla dziecka</label>
            <select id="kid" className="input" value={kidId} onChange={(e) => pickKid(e.target.value)}>
              <option value="">— bez przypisania —</option>
              {kids.map((k) => <option key={k.id} value={k.id}>{k.avatar} {k.name}</option>)}
            </select>
          </div>
        </div>
        <div>
          <span className="label">Grupa wiekowa</span>
          <div className="flex flex-wrap gap-2">
            {AGE_GROUPS.map((a) => (
              <button type="button" key={a.id} onClick={() => setAge(a.id)} title={a.hint} className={`rounded-full border-2 px-4 py-1.5 text-sm font-bold ${age === a.id ? "border-grape bg-grape-soft text-grape" : "border-line"}`}>{a.label}</button>
            ))}
          </div>
        </div>
      </section>

      <section className={section}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-3 text-xl font-black">{num(2)} Styl</h2>
          <div className="flex rounded-full bg-cream p-1 text-sm font-bold">
            {(["wszystkie", "dzieci", "dorośli"] as const).map((a) => (
              <button type="button" key={a} onClick={() => setAudience(a)} className={`rounded-full px-3 py-1 capitalize ${audience === a ? "bg-paper shadow" : "text-muted"}`}>{a}</button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {styles.map((s) => (
            <button type="button" key={s.id} onClick={() => setStyleId(s.id)} className={`rounded-2xl border-2 p-4 text-left transition ${styleId === s.id ? "border-grape bg-grape-soft" : "border-line hover:border-grape/50"}`}>
              <div className="text-3xl">{s.emoji}</div>
              <p className="mt-1 font-black">{s.name}</p>
              <p className="text-xs text-muted">{s.complexity}</p>
            </button>
          ))}
        </div>
      </section>

      <section className={section}>
        <h2 className="flex items-center gap-3 text-xl font-black">{num(3)} Format i strony</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="format">Format</label>
            <select id="format" className="input" value={format} onChange={(e) => setFormat(e.target.value as PageFormat)}>
              {FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="count">Liczba stron: {count}</label>
            <input id="count" type="range" min={1} max={50} value={count} onChange={(e) => setCount(Number(e.target.value))} className="mt-3 w-full accent-grape" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex items-center gap-3 rounded-2xl bg-cream p-3 font-bold"><input type="checkbox" className="h-5 w-5 accent-grape" checked={titlePage} onChange={(e) => setTitlePage(e.target.checked)} /> Strona tytułowa</label>
          <label className="flex items-center gap-3 rounded-2xl bg-cream p-3 font-bold"><input type="checkbox" className="h-5 w-5 accent-grape" checked={blankBacks} onChange={(e) => setBlankBacks(e.target.checked)} /> Co druga strona pusta</label>
          <label className="rounded-2xl bg-cream p-3 font-bold">Ramka: {border ? `grubość ${border}` : "brak"}
            <input type="range" min={0} max={5} value={border} onChange={(e) => setBorder(Number(e.target.value))} className="w-full accent-grape" />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-cream p-3">
          <label className="flex items-center gap-3 font-bold"><input type="checkbox" className="h-5 w-5 accent-grape" checked={nameOn} onChange={(e) => setNameOn(e.target.checked)} /> ✨ Imię dziecka na każdej stronie</label>
          {nameOn && (
            <input aria-label="Imię na stronie" className="input max-w-56" maxLength={24} value={nameText} onChange={(e) => setNameText(e.target.value)} placeholder="np. Zosia" />
          )}
          <p className="w-full text-sm text-muted">Duże, grube litery u góry strony, do pokolorowania. Nic nie kosztuje.</p>
        </div>
        {(() => {
          const kid = kids.find((k) => k.id === kidId);
          return kid?.hero ? (
            <label className="flex items-center gap-3 rounded-2xl bg-cream p-3 font-bold">
              <input type="checkbox" className="h-5 w-5 accent-grape" checked={asHero} onChange={(e) => setAsHero(e.target.checked)} />
              🦸 {kid.name} jako bohater na każdej stronie
              <span className="text-sm font-normal text-muted">({kid.hero_pl})</span>
            </label>
          ) : null;
        })()}
      </section>

      <section className={section}>
        <h2 className="flex items-center gap-3 text-xl font-black">{num(4)} Dodatkowe życzenia</h2>
        <div>
          <label className="label" htmlFor="instr">Instrukcje dla wszystkich stron</label>
          <input id="instr" className="input" value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="np. zawsze z uśmiechniętym słońcem, bez pojazdów" />
        </div>
        <label className="flex items-center gap-3 font-bold"><input type="checkbox" className="h-5 w-5 accent-grape" checked={ownScenes} onChange={(e) => setOwnScenes(e.target.checked)} /> Chcę sama opisać wybrane strony</label>
        {ownScenes && (
          <div className="grid gap-2">
            <p className="text-sm text-muted">Puste pola Fiku wymyśli sam.</p>
            {Array.from({ length: count }, (_, i) => (
              <input key={i} className="input" value={scenes[i] ?? ""} onChange={(e) => { const s = [...scenes]; s[i] = e.target.value; setScenes(s); const en = [...scenesEn]; en[i] = ""; setScenesEn(en); }} placeholder={`Strona ${i + 1}`} />
            ))}
          </div>
        )}
        <p className="text-sm text-muted">Fiku nie umieszcza napisów na rysunkach, więc imiona i tytuły dodajemy na stronie tytułowej.</p>
      </section>

      {error && (
        <p className="rounded-2xl bg-berry/10 px-4 py-3 font-bold text-berry">
          {error} {/piórnik/i.test(error) && <a className="underline" href="/panel/piornik">Doładuj kredki</a>}
        </p>
      )}
      <div className="sticky bottom-4 flex items-center justify-between gap-4 rounded-full bg-ink px-4 py-3 text-white shadow-xl sm:px-6">
        <span className="text-sm sm:text-base">{count} {count === 1 ? "strona" : count < 5 ? "strony" : "stron"} · {STYLES.find((s) => s.id === styleId)?.name}
          {pricePerPage !== null && <> · ok. {(count * pricePerPage).toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kredki</>}
        </span>
        <button className="btn-primary" disabled={busy}>{busy ? "Fiku planuje strony…" : "Utwórz kolorowankę ✨"}</button>
      </div>
    </form>
  );
}
