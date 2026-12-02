"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Fiku from "@/components/Fiku";
import { BOOK_THEMES } from "@/lib/book/words";
import { DIFFICULTIES, PUZZLE_KINDS, type Difficulty, type PuzzleKind, type Script } from "@/lib/book/types";
import type { AgeGroup, Kid, PageFormat } from "@/lib/types";

const FORMATS: { id: PageFormat; label: string }[] = [
  { id: "a4", label: "A4 (drukarka domowa)" },
  { id: "square", label: "8,5×8,5 cala (kwadrat, jak KDP)" },
  { id: "letter", label: "8,5×11 cala (Letter)" },
];

const PRESETS: { label: string; kinds: PuzzleKind[] }[] = [
  { label: "🎉 Mix łamigłówek", kinds: ["wykreslanka", "krzyzowka", "labirynt", "kropki", "roznice", "szyfr", "rozsypanka", "sudoku"] },
  { label: "✏️ Same krzyżówki", kinds: ["krzyzowka"] },
  { label: "🔎 Same wykreślanki", kinds: ["wykreslanka"] },
  { label: "✍️ Nauka pisania", kinds: ["szlaczki", "pisanie"] },
  { label: "🧮 Liczę i czytam", kinds: ["dzialania", "szyfr", "literki", "rozsypanka"] },
];

const GROUPS = [
  { id: "slowa", label: "Słowa i litery" },
  { id: "logika", label: "Liczenie i logika" },
  { id: "pisanie", label: "Pisanie odręczne" },
] as const;

const difficultyFor = (age: AgeGroup): Difficulty => (age === "maluch" || age === "przedszkolak" ? "latwy" : age === "szkolny" ? "sredni" : "trudny");
const plural = (n: number) => (n === 1 ? "strona" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? "strony" : "stron");

const zl = (v: number) => `${v.toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kredki`;

export default function BookCreator({ kids, initialKid, pagePrice }: { kids: Kid[]; initialKid?: string; pagePrice: number | null }) {
  const router = useRouter();
  const startKid = kids.find((k) => k.id === initialKid);
  const [kidId, setKidId] = useState(startKid?.id ?? "");
  const [name, setName] = useState(startKid?.name ?? "");
  const [difficulty, setDifficulty] = useState<Difficulty>(startKid ? difficultyFor(startKid.age_group) : "sredni");
  const [themeId, setThemeId] = useState("zima");
  const [ownTheme, setOwnTheme] = useState("");
  const [words, setWords] = useState("");
  const [showWords, setShowWords] = useState(false);
  const [kinds, setKinds] = useState<PuzzleKind[]>(PRESETS[0].kinds);
  const [script, setScript] = useState<Script>("pisane");
  const [format, setFormat] = useState<PageFormat>("a4");
  const [count, setCount] = useState(20);
  const [title, setTitle] = useState("");
  const [titlePage, setTitlePage] = useState(true);
  const [answers, setAnswers] = useState(true);
  const [cover, setCover] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const own = themeId === "wlasny";
  const writing = kinds.includes("szlaczki") || kinds.includes("pisanie");

  function pickKid(id: string) {
    setKidId(id);
    const kid = kids.find((k) => k.id === id);
    if (kid) {
      setName(kid.name);
      setDifficulty(difficultyFor(kid.age_group));
    }
  }

  const toggle = (k: PuzzleKind) => setKinds((list) => (list.includes(k) ? list.filter((x) => x !== k) : [...list, k]));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!kinds.length) return setError("Wybierz przynajmniej jeden rodzaj zadań.");
    setBusy(true);
    setError("");
    const res = await fetch("/api/books", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kid_id: kidId || null, name, difficulty, theme_id: themeId, theme: ownTheme, words,
        kinds, script, format, page_count: count, title, title_page: titlePage, answers, cover,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBusy(false);
      return setError(data.error ?? "Nie udało się utworzyć książeczki.");
    }
    router.push(`/panel/projekty/${data.id}`);
  }

  const section = "card grid gap-4 p-6";
  const num = (n: number) => <span className="grid h-8 w-8 place-items-center rounded-full bg-grape text-sm font-black text-white">{n}</span>;
  const pill = (active: boolean) => `rounded-full border-2 px-4 py-1.5 text-sm font-bold ${active ? "border-grape bg-grape-soft text-grape" : "border-line"}`;

  return (
    <form onSubmit={submit} className="grid max-w-4xl gap-5">
      <div className="card flex items-center gap-4 p-5">
        <Fiku mood="happy" size={70} />
        <div>
          <h1 className="text-3xl font-black">Activity book</h1>
          <p className="text-muted">Wykreślanki, krzyżówki, labirynty, szlaczki i nauka pisania z polskimi literami.{pagePrice ? ` Strona z zadaniami kosztuje ${zl(pagePrice)}, czyli mniej niż kolorowanka.` : ""}</p>
        </div>
      </div>

      <section className={section}>
        <h2 className="flex items-center gap-3 text-xl font-black">{num(1)} Dla kogo?</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="kid">Dziecko</label>
            <select id="kid" className="input" value={kidId} onChange={(e) => pickKid(e.target.value)}>
              <option value="">— bez przypisania —</option>
              {kids.map((k) => <option key={k.id} value={k.id}>{k.avatar} {k.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="name">Imię na okładce i do nauki pisania</label>
            <input id="name" className="input" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="np. Zosia" />
          </div>
        </div>
        <div>
          <span className="label">Poziom</span>
          <div className="flex flex-wrap gap-2">
            {DIFFICULTIES.map((d) => (
              <button type="button" key={d.id} onClick={() => setDifficulty(d.id)} className={pill(difficulty === d.id)}>{d.label} <span className="font-normal opacity-70">{d.hint}</span></button>
            ))}
          </div>
        </div>
      </section>

      <section className={section}>
        <h2 className="flex items-center gap-3 text-xl font-black">{num(2)} Temat</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {BOOK_THEMES.map((t) => (
            <button type="button" key={t.id} onClick={() => setThemeId(t.id)} className={`rounded-2xl border-2 p-3 text-center transition ${themeId === t.id ? "border-grape bg-grape-soft" : "border-line hover:border-grape/50"}`}>
              <div className="text-2xl">{t.emoji}</div>
              <p className="text-sm font-bold">{t.label}</p>
            </button>
          ))}
          <button type="button" onClick={() => setThemeId("wlasny")} className={`rounded-2xl border-2 p-3 text-center transition ${own ? "border-grape bg-grape-soft" : "border-dashed border-line hover:border-grape/50"}`}>
            <div className="text-2xl">✨</div>
            <p className="text-sm font-bold">Własny</p>
          </button>
        </div>
        {own && (
          <div>
            <label className="label" htmlFor="own">Twój temat</label>
            <input id="own" className="input" value={ownTheme} onChange={(e) => setOwnTheme(e.target.value)} placeholder="np. Urodziny Zosi, Konie, Kraina lodu" />
            <p className="mt-1 text-sm text-muted">Jeśli nie wpiszesz słów, Fiku wymyśli je z podpowiedziami (krótkie zapytanie AI, koszt poniżej grosza).</p>
          </div>
        )}
        {own || showWords ? (
          <div>
            <label className="label" htmlFor="words">Własne słowa {own ? "" : "(dodamy je do słów z tematu)"}</label>
            <textarea id="words" className="input min-h-32 font-mono text-sm" value={words} onChange={(e) => setWords(e.target.value)} placeholder={"Każde słowo w nowej linii, podpowiedź po myślniku:\nsanki – zjeżdżasz na nich z górki\nbałwan – ma nos z marchewki\nZosia – tak mam na imię"} />
          </div>
        ) : (
          <button type="button" onClick={() => setShowWords(true)} className="justify-self-start text-sm font-bold text-grape underline">+ Dodaj własne słowa (np. imiona rodziny)</button>
        )}
      </section>

      <section className={section}>
        <h2 className="flex items-center gap-3 text-xl font-black">{num(3)} Rodzaje zadań</h2>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button type="button" key={p.label} onClick={() => setKinds(p.kinds)} className="rounded-full bg-cream px-3 py-1 text-sm font-bold hover:bg-grape-soft">{p.label}</button>
          ))}
        </div>
        {GROUPS.map((g) => (
          <div key={g.id}>
            <span className="label">{g.label}</span>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {PUZZLE_KINDS.filter((k) => k.group === g.id).map((k) => (
                <label key={k.id} className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-3 ${kinds.includes(k.id) ? "border-grape bg-grape-soft" : "border-line"}`}>
                  <input type="checkbox" className="mt-1 h-5 w-5 accent-grape" checked={kinds.includes(k.id)} onChange={() => toggle(k.id)} />
                  <span>
                    <span className="font-black">{k.emoji} {k.label}</span>
                    <span className="block text-xs text-muted">{k.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>
        ))}
        {writing && (
          <div>
            <span className="label">Litery do pisania</span>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setScript("pisane")} className={pill(script === "pisane")}>Pisane (szkolne)</button>
              <button type="button" onClick={() => setScript("drukowane")} className={pill(script === "drukowane")}>Drukowane</button>
            </div>
          </div>
        )}
        <p className="text-sm text-muted">Zadania układają się na zmianę. Każde możesz potem wylosować od nowa.</p>
      </section>

      <section className={section}>
        <h2 className="flex items-center gap-3 text-xl font-black">{num(4)} Format i strony</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="format">Format</label>
            <select id="format" className="input" value={format} onChange={(e) => setFormat(e.target.value as PageFormat)}>
              {FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="count">Strony z zadaniami: {count}</label>
            <input id="count" type="range" min={1} max={60} value={count} onChange={(e) => setCount(Number(e.target.value))} className="mt-3 w-full accent-grape" />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="title">Tytuł (opcjonalnie)</label>
          <input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="np. Zimowe łamigłówki Zosi" />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex items-center gap-3 rounded-2xl bg-cream p-3 font-bold"><input type="checkbox" className="h-5 w-5 accent-grape" checked={titlePage} onChange={(e) => setTitlePage(e.target.checked)} /> Strona tytułowa</label>
          <label className="flex items-center gap-3 rounded-2xl bg-cream p-3 font-bold"><input type="checkbox" className="h-5 w-5 accent-grape" checked={answers} onChange={(e) => setAnswers(e.target.checked)} /> Rozwiązania na końcu</label>
          <label className="flex items-center gap-3 rounded-2xl bg-cream p-3 font-bold"><input type="checkbox" className="h-5 w-5 accent-grape" checked={cover} disabled={!titlePage} onChange={(e) => setCover(e.target.checked)} /> Okładka do kolorowania (AI)</label>
        </div>
        {cover && titlePage && <p className="text-sm text-muted">Fiku narysuje jeden obrazek na okładkę, tak jak stronę kolorowanki, i policzy go jak jedną kolorowankę.</p>}
      </section>

      {error && <p className="rounded-2xl bg-berry/10 px-4 py-3 font-bold text-berry">{error}</p>}
      <div className="sticky bottom-4 flex items-center justify-between gap-4 rounded-full bg-ink px-4 py-3 text-white shadow-xl sm:px-6">
        <span className="text-sm sm:text-base">{count} {plural(count)}{pagePrice ? ` · ${zl(count * pagePrice)}` : ""} · {kinds.length} {kinds.length === 1 ? "rodzaj" : kinds.length < 5 ? "rodzaje" : "rodzajów"} zadań</span>
        <button className="btn-primary" disabled={busy || !kinds.length}>{busy ? "Fiku układa zadania…" : "Utwórz książeczkę 🧩"}</button>
      </div>
    </form>
  );
}
