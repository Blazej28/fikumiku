"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Fiku from "@/components/Fiku";
import { getStyle } from "@/lib/styles";
import { AGE_GROUPS, type Kid, type Page, type Project } from "@/lib/types";
import { formatInfo } from "@/lib/formats";

const PARALLEL = 2;

export default function ProjectView({ project, initialPages, kid, autostart }: { project: Project; initialPages: Page[]; kid?: Kid; autostart: boolean }) {
  const router = useRouter();
  const [pages, setPages] = useState(initialPages);
  const [title, setTitle] = useState(project.title);
  const [options, setOptions] = useState(project.options);
  const [running, setRunning] = useState(false);
  const [addCount, setAddCount] = useState(1);
  const [addScene, setAddScene] = useState("");
  const [addError, setAddError] = useState("");
  const needsScene = project.source === "mail";
  const [editing, setEditing] = useState<string | null>(null);
  const [sceneDraft, setSceneDraft] = useState("");
  const [notice, setNotice] = useState("");
  const [mailing, setMailing] = useState(false);
  const [otherOpen, setOtherOpen] = useState(false);
  const [otherTo, setOtherTo] = useState("");
  const [turning, setTurning] = useState(false);
  // Which pages are landscape: read from each drawing's own shape.
  const [wide, setWide] = useState<Record<string, boolean>>({});

  async function emailPdf(to?: string) {
    setMailing(true);
    setNotice("");
    try {
      const res = await fetch(`/api/projects/${project.id}/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(to ? { to } : {}),
      });
      const data: { to?: string; error?: string } = await res.json();
      setNotice(res.ok ? `Wysłane na ${data.to}. Sprawdź skrzynkę za minutę.` : data.error ?? "Nie udało się wysłać.");
      if (res.ok && to) {
        setOtherOpen(false);
        setOtherTo("");
      }
    } catch {
      setNotice("Nie udało się wysłać. Spróbuj jeszcze raz.");
    } finally {
      setMailing(false);
    }
  }
  const started = useRef(false);
  const noFunds = useRef(false);
  const style = getStyle(project.style_id);
  const f = formatInfo(project.format);
  const backHref = project.source === "kid" ? "/panel/projekty?zrodlo=dzieci" : project.source === "mail" ? "/panel/projekty?zrodlo=zdjecia" : "/panel/projekty";
  const turnable = project.format === "a4" || project.format === "a4-poziomo";
  const tall = Math.max(f.widthIn, f.heightIn);
  const short = Math.min(f.widthIn, f.heightIn);
  const aspect = (id: string) => (id in wide ? (wide[id] ? `${tall} / ${short}` : `${short} / ${tall}`) : `${f.widthIn} / ${f.heightIn}`);

  /** Turns one page between portrait and landscape (re-fits the drawing, no redraw). */
  async function rotate(page: Page) {
    if (turning) return;
    setTurning(true);
    try {
      const res = await fetch(`/api/pages/${page.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orientation: wide[page.id] ? "pionowo" : "poziomo" }),
      });
      const data: { image_path?: string; error?: string } = await res.json();
      if (!res.ok || !data.image_path) return setNotice(data.error ?? "Nie udało się obrócić strony.");
      patchPage(page.id, { image_path: data.image_path });
      setWide((w) => ({ ...w, [page.id]: !w[page.id] }));
    } finally {
      setTurning(false);
    }
  }

  const patchPage = (id: string, p: Partial<Page>) => setPages((list) => list.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const generate = useCallback(async (id: string) => {
    patchPage(id, { status: "generating", error: null });
    try {
      const res = await fetch(`/api/pages/${id}/generate`, { method: "POST" });
      const data = await res.json();
      if (res.status === 402) {
        noFunds.current = true;
        setNotice(data.error);
        patchPage(id, { status: "pending", error: null });
        return;
      }
      if (!res.ok) throw new Error(data.error);
      patchPage(id, data);
    } catch (e) {
      patchPage(id, { status: "error", error: e instanceof Error ? e.message : "Błąd" });
    }
  }, []);

  const runQueue = useCallback(async (ids: string[]) => {
    if (!ids.length) return;
    noFunds.current = false;
    setRunning(true);
    const queue = [...ids];
    await Promise.all(
      Array.from({ length: PARALLEL }, async () => {
        while (queue.length && !noFunds.current) await generate(queue.shift()!);
      }),
    );
    setRunning(false);
    router.refresh();
  }, [generate, router]);

  useEffect(() => {
    if (autostart && !started.current) {
      started.current = true;
      runQueue(initialPages.filter((p) => p.status === "pending" || p.status === "error").map((p) => p.id));
      router.replace(`/panel/projekty/${project.id}`);
    }
  }, [autostart, initialPages, project.id, router, runQueue]);

  async function saveProject(patch: { title?: string; options?: Partial<Project["options"]> }) {
    await fetch(`/api/projects/${project.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
  }

  function toggle(key: "titlePage" | "blankBacks") {
    const next = { ...options, [key]: !options[key] };
    setOptions(next);
    saveProject({ options: next });
  }

  async function addPages() {
    setAddError("");
    if (needsScene && !addScene.trim()) return setAddError("Napisz najpierw, co ma być na nowej stronie.");
    setNotice("Fiku wymyśla nowe strony…");
    const res = await fetch(`/api/projects/${project.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add_pages", count: addCount, scene: addScene.trim() }),
    });
    const data = await res.json().catch(() => ({}));
    setNotice("");
    if (!res.ok) return setAddError(data.error ?? "Nie udało się dodać stron.");
    const created: Page[] = data;
    setAddScene("");
    setPages((p) => [...p, ...created]);
    runQueue(created.map((p) => p.id));
  }

  async function duplicate() {
    const res = await fetch(`/api/projects/${project.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "duplicate" }) });
    const copy = await res.json();
    if (res.ok) router.push(`/panel/projekty/${copy.id}`);
  }

  async function remove() {
    if (!window.confirm("Usunąć cały projekt razem z rysunkami?")) return;
    await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
    router.push("/panel/projekty");
    router.refresh();
  }

  async function saveScene(page: Page, redraw: boolean) {
    const res = await fetch(`/api/pages/${page.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scene: sceneDraft }) });
    if (!res.ok) return;
    patchPage(page.id, { scene: sceneDraft, prompt_en: null });
    setEditing(null);
    if (redraw) runQueue([page.id]);
  }

  async function deletePage(page: Page) {
    if (!window.confirm("Usunąć tę stronę?")) return;
    await fetch(`/api/pages/${page.id}`, { method: "DELETE" });
    setPages((p) => p.filter((x) => x.id !== page.id));
  }

  const done = pages.filter((p) => p.status === "done").length;
  const busy = pages.some((p) => p.status === "generating");
  const waiting = pages.filter((p) => p.status === "pending" || p.status === "error");

  return (
    <div className="grid gap-5">
      <Link href={backHref} className="justify-self-start text-sm font-bold text-grape">← Wróć do projektów</Link>
      <div className="card grid gap-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <input value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => title.trim() && title !== project.title && saveProject({ title })} className="w-full rounded-xl bg-transparent text-3xl font-black outline-none focus:bg-cream" aria-label="Tytuł" />
            <p className="mt-1 text-muted">
              {style.emoji} {style.name} · {AGE_GROUPS.find((a) => a.id === project.age_group)?.label} · {f.label} {kid ? `· ${kid.avatar} ${kid.name}` : ""}
            </p>
            <p className="mt-1 text-sm text-muted">Temat: {project.theme}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={done ? `/api/projects/${project.id}/pdf` : undefined} aria-disabled={!done} className={`btn-primary ${done ? "" : "pointer-events-none opacity-50"}`}>⬇ Pobierz PDF</a>
            <button onClick={() => emailPdf()} disabled={!done || mailing} className="btn-soft">{mailing ? "Wysyłam…" : "✉ Wyślij na mój e-mail"}</button>
            <button onClick={() => setOtherOpen((v) => !v)} disabled={!done} className="btn-soft">✉ Wyślij komuś</button>
            <button onClick={duplicate} className="btn-soft">Duplikuj</button>
            <button onClick={remove} className="btn-soft text-berry">Usuń</button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2 rounded-full bg-cream px-3 py-1.5 font-bold"><input type="checkbox" className="accent-grape" checked={options.titlePage} onChange={() => toggle("titlePage")} /> Strona tytułowa</label>
          <label className="flex items-center gap-2 rounded-full bg-cream px-3 py-1.5 font-bold"><input type="checkbox" className="accent-grape" checked={options.blankBacks} onChange={() => toggle("blankBacks")} /> Co druga pusta</label>
          <label className="flex items-center gap-2 rounded-full bg-cream px-3 py-1.5 font-bold">Ramka
            <select value={options.border} onChange={(e) => { const next = { ...options, border: Number(e.target.value) }; setOptions(next); saveProject({ options: next }); }} className="bg-transparent">
              {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n || "brak"}</option>)}
            </select>
          </label>
          <span className="ml-auto font-bold">{done}/{pages.length} gotowych</span>
        </div>
        {(busy || running) && (
          <div className="flex items-center gap-4 rounded-2xl bg-grape-soft p-3">
            <Fiku mood="drawing" size={44} />
            <div className="flex-1">
              <p className="font-bold text-grape">Fiku rysuje… możesz zostawić tę stronę otwartą.</p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white"><div className="h-full bg-grape transition-all" style={{ width: `${(done / Math.max(1, pages.length)) * 100}%` }} /></div>
            </div>
          </div>
        )}
        {!running && waiting.length > 0 && (
          <button onClick={() => runQueue(waiting.map((p) => p.id))} className="btn-primary self-start">Narysuj brakujące strony ({waiting.length})</button>
        )}
        {otherOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              emailPdf(otherTo.trim());
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <input type="email" required className="input max-w-xs" placeholder="np. babcia@poczta.pl" value={otherTo} onChange={(e) => setOtherTo(e.target.value)} aria-label="Adres e-mail odbiorcy" />
            <button className="btn-primary" disabled={mailing}>{mailing ? "Wysyłam…" : "Wyślij PDF"}</button>
          </form>
        )}
        {notice && (
          <p className="text-sm font-bold text-grape">
            {notice}{" "}
            {/piórnik/i.test(notice) && <a className="underline" href="/panel/piornik">Doładuj kredki</a>}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
        {pages.map((p, i) => (
          <div key={p.id} className="card flex flex-col overflow-hidden">
            <div className="relative grid place-items-center border-b border-line bg-white" style={{ aspectRatio: aspect(p.id) }}>
              {p.status === "done" && p.image_path ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/files/${p.image_path}?w=480`}
                  alt={p.scene}
                  className="h-full w-full object-contain p-2"
                  onLoad={(e) => {
                    const im = e.currentTarget;
                    const isWide = im.naturalWidth > im.naturalHeight;
                    setWide((w) => (w[p.id] === isWide ? w : { ...w, [p.id]: isWide }));
                  }}
                />
              ) : p.status === "generating" ? (
                <Fiku mood="drawing" size={50} />
              ) : p.status === "error" ? (
                <p className="p-3 text-center text-xs text-berry">{p.error ?? "Nie udało się"}</p>
              ) : (
                <span className="text-3xl opacity-40">{style.emoji}</span>
              )}
              <span className="absolute left-2 top-2 rounded-full bg-ink px-2 text-xs font-bold text-white">{i + 1}</span>
            </div>
            <div className="flex flex-1 flex-col gap-2 p-3">
              {editing === p.id ? (
                <>
                  <textarea className="input min-h-20 text-sm" value={sceneDraft} onChange={(e) => setSceneDraft(e.target.value)} />
                  <div className="flex flex-wrap items-center gap-2">
                    <button onClick={() => saveScene(p, false)} className="btn-primary px-3 py-1.5 text-sm">Zapisz</button>
                    <button onClick={() => saveScene(p, true)} className="btn-soft px-3 py-1.5 text-sm">Zapisz i narysuj od nowa</button>
                    <button onClick={() => setEditing(null)} className="text-sm underline">Anuluj</button>
                  </div>
                </>
              ) : (
                <p className={`text-sm ${project.options.story ? "" : "line-clamp-3"}`}>{p.scene}</p>
              )}
              {editing !== p.id && (
                <div className="mt-auto flex flex-wrap gap-x-3 gap-y-1 pt-1 text-xs font-bold">
                  <button disabled={p.status === "generating"} onClick={() => runQueue([p.id])} className="text-grape disabled:opacity-40">↻ Jeszcze raz</button>
                  <button onClick={() => { setEditing(p.id); setSceneDraft(p.scene); }} className="text-grape">{project.options.story ? "✎ Zmień tekst" : "✎ Zmień opis"}</button>
                  {turnable && p.status === "done" && p.image_path && (
                    <button disabled={turning} onClick={() => rotate(p)} className="text-grape disabled:opacity-40" title="Zmień orientację tej strony">
                      {wide[p.id] ? "▯ Pionowo" : "▭ Poziomo"}
                    </button>
                  )}
                  {p.image_path && <a href={`/api/files/${p.image_path}?download=1`} className="text-grape">PNG</a>}
                  <button onClick={() => deletePage(p)} className="text-muted">Usuń</button>
                </div>
              )}
            </div>
          </div>
        ))}
        <div className="card grid content-center gap-3 border-dashed p-4 text-center">
          <p className="font-bold">Dogeneruj strony</p>
          <select className="input" value={addCount} onChange={(e) => setAddCount(Number(e.target.value))}>
            {[1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <textarea
            className="input min-h-20 text-sm"
            value={addScene}
            onChange={(e) => setAddScene(e.target.value)}
            placeholder={needsScene ? "Co ma być na stronie? np. kotek na kocyku" : "Co ma być na stronie? (puste = Fiku wymyśli coś do tematu)"}
          />
          {addError && <p className="text-sm font-bold text-red-600">{addError}</p>}
          <button onClick={addPages} disabled={running || (needsScene && !addScene.trim())} className="btn-soft">+ Dodaj</button>
        </div>
      </div>
    </div>
  );
}
