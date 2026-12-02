"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Fiku from "@/components/Fiku";
import { DIFFICULTIES, PUZZLE_KINDS, type BookPage, type CoverPage, type PuzzleKind } from "@/lib/book/types";
import { formatInfo } from "@/lib/formats";
import type { Kid, Page, Project } from "@/lib/types";

type View = { key: string; src: string; label: string; pageId?: string };

const parse = (p: Page): BookPage | CoverPage | null => {
  try {
    return JSON.parse(p.scene);
  } catch {
    return null;
  }
};

const zl = (v: number) => `${v.toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} zł`;

export default function BookView({ project: initial, initialPages, kid, pagePrice }: { project: Project; initialPages: Page[]; kid?: Kid; pagePrice: number | null }) {
  const router = useRouter();
  const [project, setProject] = useState(initial);
  const [pages, setPages] = useState(initialPages);
  const [title, setTitle] = useState(initial.title);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [addKind, setAddKind] = useState<PuzzleKind>(initial.options.book?.kinds[0] ?? "wykreslanka");
  const [addCount, setAddCount] = useState(2);
  const [otherOpen, setOtherOpen] = useState(false);
  const [otherTo, setOtherTo] = useState("");
  const book = project.options.book!;

  const rows = useMemo(() => pages.map((p) => ({ row: p, data: parse(p) })).sort((a, b) => a.row.position - b.row.position), [pages]);
  const cover = rows.find((r) => r.data?.kind === "okladka");
  const puzzles = rows.filter((r): r is { row: Page; data: BookPage } => Boolean(r.data) && r.data!.kind !== "okladka");
  const solvable = puzzles.filter((r) => r.data.kind !== "szlaczki" && r.data.kind !== "pisanie").length;
  const answerPages = book.answers ? Math.ceil(solvable / 4) : 0;
  const offset = project.options.titlePage ? 1 : 0;
  const stamp = pages.map((p) => p.updated_at).sort().at(-1) + `-${pages.length}-${book.answers}-${project.options.titlePage}`;
  const svg = (n: number, v: string) => `/api/books/${project.id}/svg?page=${n}&v=${encodeURIComponent(v)}`;
  const total = offset + puzzles.length + answerPages;

  async function act(body: Record<string, unknown>, label: string) {
    setBusy(label);
    setNotice("");
    try {
      const res = await fetch(`/api/books/${project.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) return setNotice(data.error ?? "Coś poszło nie tak.");
      setProject(data.project);
      setPages(data.pages);
    } finally {
      setBusy(null);
    }
  }

  async function removePage(id: string) {
    if (!confirm("Usunąć tę stronę z książeczki?")) return;
    setBusy(id);
    await fetch(`/api/pages/${id}`, { method: "DELETE" });
    setPages((list) => list.filter((p) => p.id !== id));
    setOpen((o) => (o === null ? o : Math.max(0, Math.min(o, views.length - 2))));
    setBusy(null);
  }

  async function drawCover(id: string) {
    setBusy("cover");
    setNotice("");
    try {
      const res = await fetch(`/api/pages/${id}/generate`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) return setNotice(data.error ?? "Nie udało się narysować okładki.");
      setPages((list) => list.map((p) => (p.id === id ? data : p)));
    } finally {
      setBusy(null);
    }
  }

  async function saveTitle() {
    if (title.trim() === project.title) return;
    await fetch(`/api/projects/${project.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) });
    setProject({ ...project, title: title.trim() });
  }

  async function emailPdf(to?: string) {
    setBusy("mail");
    setNotice("");
    try {
      const res = await fetch(`/api/projects/${project.id}/email`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(to ? { to } : {}) });
      const data: { to?: string; error?: string } = await res.json();
      setNotice(res.ok ? `Wysłane na ${data.to}. Sprawdź skrzynkę za minutę.` : data.error ?? "Nie udało się wysłać.");
      if (res.ok && to) {
        setOtherOpen(false);
        setOtherTo("");
      }
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!confirm("Usunąć całą książeczkę?")) return;
    await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
    router.push("/panel/projekty?zrodlo=booki");
  }

  // Every page of the PDF in order: title, puzzles, answers. Clicking one opens a preview window.
  const views: View[] = [
    ...(project.options.titlePage ? [{ key: "title", src: svg(0, `${project.title}-${book.name}-${cover?.row.updated_at ?? ""}`), label: "Strona tytułowa" }] : []),
    ...puzzles.map((r, i) => ({ key: r.row.id, src: svg(offset + i, `${r.row.updated_at}-${offset + i}`), label: r.data.title, pageId: r.row.id })),
    ...Array.from({ length: answerPages }, (_, k) => ({ key: `a${k}`, src: svg(offset + puzzles.length + k, stamp), label: `Rozwiązania${answerPages > 1 ? ` ${k + 1}` : ""}` })),
  ];
  const [open, setOpen] = useState<number | null>(null);
  // The phone/browser back button closes the preview instead of leaving the page.
  const openAt = (i: number) => {
    window.history.pushState({ podglad: true }, "");
    setOpen(i);
  };
  const closeLightbox = useCallback(() => {
    if (window.history.state?.podglad) window.history.back();
    else setOpen(null);
  }, []);
  useEffect(() => {
    const onPop = () => setOpen(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const pageActions = (id: string) => (
    <>
      <button onClick={() => act({ action: "regenerate", page_id: id }, id)} disabled={Boolean(busy)} className="btn-soft px-3 py-1.5 text-sm">{busy === id ? "Losuję…" : "🎲 Inna wersja"}</button>
      <button onClick={() => removePage(id)} disabled={Boolean(busy)} className="btn-soft px-3 py-1.5 text-sm text-berry" aria-label="Usuń stronę">🗑</button>
    </>
  );

  const level = DIFFICULTIES.find((d) => d.id === book.difficulty)?.label;
  const kinds = [...new Set(puzzles.map((r) => r.data.kind))];

  return (
    <div className="grid gap-5">
      <div className="card grid gap-4 p-6">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-grape-soft px-3 py-1 font-bold text-grape">🧩 Activity book</span>
          <span className="rounded-full bg-cream px-3 py-1 font-bold">{project.theme}</span>
          <span className="rounded-full bg-cream px-3 py-1 font-bold">Poziom: {level}</span>
          {kid && <span className="rounded-full px-3 py-1 font-bold" style={{ background: kid.color + "33" }}>{kid.avatar} {kid.name}</span>}
        </div>
        <input className="input text-2xl font-black" value={title} onChange={(e) => setTitle(e.target.value)} onBlur={saveTitle} />
        <p className="text-muted">{total} stron w PDF · {formatInfo(project.format).label} · {kinds.map((k) => PUZZLE_KINDS.find((x) => x.id === k)?.emoji).join(" ")}</p>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/projects/${project.id}/pdf`} className="btn-primary">⬇ Pobierz PDF</a>
          <button onClick={() => emailPdf()} disabled={busy === "mail"} className="btn-soft">{busy === "mail" ? "Wysyłam…" : "✉ Wyślij na mój e-mail"}</button>
          <button onClick={() => setOtherOpen((v) => !v)} className="btn-soft">✉ Wyślij komuś</button>
          <button onClick={remove} className="btn-soft text-berry">Usuń</button>
        </div>
        {otherOpen && (
          <form onSubmit={(e) => { e.preventDefault(); emailPdf(otherTo); }} className="flex flex-wrap gap-2">
            <input type="email" required className="input max-w-sm" value={otherTo} onChange={(e) => setOtherTo(e.target.value)} placeholder="np. babcia@example.com" />
            <button className="btn-primary" disabled={busy === "mail"}>Wyślij PDF</button>
          </form>
        )}
        <div className="flex flex-wrap gap-3 text-sm font-bold">
          <label className="flex items-center gap-2 rounded-2xl bg-cream px-3 py-2"><input type="checkbox" className="h-5 w-5 accent-grape" checked={book.answers} onChange={(e) => act({ action: "settings", answers: e.target.checked }, "settings")} /> Rozwiązania na końcu</label>
          <label className="flex items-center gap-2 rounded-2xl bg-cream px-3 py-2"><input type="checkbox" className="h-5 w-5 accent-grape" checked={project.options.titlePage} onChange={(e) => act({ action: "settings", title_page: e.target.checked }, "settings")} /> Strona tytułowa</label>
        </div>
        {notice && <p className="rounded-2xl bg-cream px-4 py-2 text-sm font-bold">{notice}</p>}
      </div>

      {cover && cover.row.status !== "done" && project.options.titlePage && (
        <div className="card flex flex-wrap items-center gap-4 p-5">
          <Fiku mood={busy === "cover" ? "drawing" : "idle"} size={50} />
          <p className="flex-1">{busy === "cover" ? "Fiku rysuje okładkę…" : cover.row.status === "error" ? "Okładka się nie udała. Spróbuj jeszcze raz." : "Okładka do kolorowania czeka na narysowanie."}</p>
          <button onClick={() => drawCover(cover.row.id)} disabled={busy === "cover"} className="btn-primary">🎨 Narysuj okładkę</button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {views.map((v, i) => (
          <Thumb key={v.key} src={v.src} label={v.label} working={busy === v.pageId} onOpen={() => openAt(i)}>
            {v.pageId && pageActions(v.pageId)}
          </Thumb>
        ))}
        <div className="card grid content-center gap-3 border-dashed p-4 text-center">
          <p className="font-black">Dodaj strony</p>
          <select className="input" value={addKind} onChange={(e) => setAddKind(e.target.value as PuzzleKind)}>
            {PUZZLE_KINDS.map((k) => <option key={k.id} value={k.id}>{k.emoji} {k.label}</option>)}
          </select>
          <input type="number" min={1} max={20} className="input" value={addCount} onChange={(e) => setAddCount(Number(e.target.value))} />
          <button onClick={() => act({ action: "add", kind: addKind, count: addCount }, "add")} disabled={Boolean(busy)} className="btn-soft">{busy === "add" ? "Układam…" : `+ Dodaj${pagePrice ? ` (${zl(addCount * pagePrice)})` : ""}`}</button>
          {pagePrice ? <p className="text-xs text-muted">„Inna wersja” strony kosztuje {zl(pagePrice)}.</p> : null}
        </div>
      </div>
      {open !== null && views[open] && (
        <Lightbox
          view={views[open]}
          index={open}
          total={views.length}
          onClose={closeLightbox}
          onMove={(d) => setOpen((o) => (o === null ? o : Math.min(views.length - 1, Math.max(0, o + d))))}
        >
          {views[open].pageId && pageActions(views[open].pageId!)}
        </Lightbox>
      )}
    </div>
  );
}

function Lightbox({ view, index, total, onClose, onMove, children }: { view: View; index: number; total: number; onClose: () => void; onMove: (d: number) => void; children?: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onMove(1);
      if (e.key === "ArrowLeft") onMove(-1);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, onMove]);
  const arrow = "grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/90 text-2xl font-black text-ink shadow-lg transition hover:bg-white disabled:opacity-30";
  // Rendered into <body> so the panel's sidebar and layout can't cover it.
  return createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col bg-ink/80 p-3 backdrop-blur-sm sm:p-6" role="dialog" aria-modal="true" aria-label={view.label} onClick={onClose}>
      <div className="mx-auto flex w-full max-w-3xl items-center gap-3 pb-3 text-white" onClick={(e) => e.stopPropagation()}>
        <p className="mr-auto text-lg font-black">{view.label} <span className="text-sm font-bold opacity-70">· {index + 1} z {total}</span></p>
        <div className="flex flex-wrap gap-2 [&_.btn-soft]:bg-white">{children}</div>
        <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-white text-xl font-black text-ink" aria-label="Zamknij">✕</button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center gap-3">
        <button className={`${arrow} absolute left-0 z-10 sm:static`} disabled={index === 0} onClick={(e) => { e.stopPropagation(); onMove(-1); }} aria-label="Poprzednia strona">‹</button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={view.src} alt={view.label} onClick={(e) => e.stopPropagation()} className="max-h-[calc(100dvh-9rem)] w-auto min-w-0 max-w-full rounded-xl bg-white object-contain shadow-2xl" />
        <button className={`${arrow} absolute right-0 z-10 sm:static`} disabled={index === total - 1} onClick={(e) => { e.stopPropagation(); onMove(1); }} aria-label="Następna strona">›</button>
      </div>
      <p className="pt-2 text-center text-xs text-white/70">Esc albo kliknięcie obok zamyka podgląd · strzałki zmieniają stronę</p>
    </div>,
    document.body,
  );
}

function Thumb({ src, label, working, onOpen, children }: { src: string; label: string; working?: boolean; onOpen: () => void; children?: React.ReactNode }) {
  return (
    <div className="card flex flex-col overflow-hidden">
      <button type="button" onClick={onOpen} title="Powiększ" className={`block cursor-zoom-in border-b border-line bg-white p-2 ${working ? "opacity-40" : ""}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={label} loading="lazy" className="mx-auto aspect-[8.27/11.69] w-full object-contain" />
      </button>
      <div className="grid gap-2 p-3">
        <p className="font-bold">{label}</p>
        {children && <div className="flex flex-wrap gap-2">{children}</div>}
      </div>
    </div>
  );
}
