"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { buildWalls, floodFill, hexToRgb } from "@/lib/coloring/fill";

const COLORS = [
  "#e63946", "#ff7b9c", "#ff8a3d", "#ffd23f", "#fff3a3", "#8ac926", "#2a9d4b", "#2ec4b6",
  "#7fd3f7", "#3a86ff", "#1d3a8a", "#7c5cff", "#c77dff", "#f1c8a5", "#b07850", "#6b4226",
  "#9aa0a6", "#2b2140",
];
const SIZES = [
  { id: "s", px: 10, dot: 10 },
  { id: "m", px: 24, dot: 18 },
  { id: "l", px: 48, dot: 28 },
];
type Tool = "fill" | "brush" | "eraser";
const MAX_UNDO = 6;

export interface ColoringProps {
  kid: { id: string; name: string; color: string };
  lineSrc: string;
  artSrc: string | null;
  pageId: string | null;
  artworkId: string | null;
  title: string;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("load"));
    img.src = src;
  });
}

export default function ColoringBoard({ kid, lineSrc, artSrc, pageId, artworkId: initialArtworkId, title }: ColoringProps) {
  const router = useRouter();
  const areaRef = useRef<HTMLDivElement>(null);
  const paintRef = useRef<HTMLCanvasElement>(null);
  const lineRef = useRef<HTMLCanvasElement>(null);
  const wallsRef = useRef<Uint8Array | null>(null);
  const undoRef = useRef<ImageData[]>([]);
  const strokeRef = useRef<{ id: number; x: number; y: number } | null>(null);

  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [display, setDisplay] = useState({ w: 0, h: 0 });
  const [tool, setTool] = useState<Tool>("fill");
  const [color, setColor] = useState(COLORS[3]);
  const [brush, setBrush] = useState(SIZES[1]);
  const [undoCount, setUndoCount] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [artworkId, setArtworkId] = useState(initialArtworkId);

  // Load the line art (and an earlier saved colouring) into the canvases.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const line = await loadImage(lineSrc);
        const art = artSrc ? await loadImage(artSrc) : null;
        if (cancelled) return;
        const w = line.naturalWidth;
        const h = line.naturalHeight;
        const lc = lineRef.current!;
        const pc = paintRef.current!;
        lc.width = pc.width = w;
        lc.height = pc.height = h;
        const lctx = lc.getContext("2d", { willReadFrequently: true })!;
        lctx.fillStyle = "#fff";
        lctx.fillRect(0, 0, w, h);
        lctx.drawImage(line, 0, 0);
        wallsRef.current = buildWalls(lctx.getImageData(0, 0, w, h).data, w, h);
        const pctx = pc.getContext("2d", { willReadFrequently: true })!;
        pctx.fillStyle = "#fff";
        pctx.fillRect(0, 0, w, h);
        if (art) pctx.drawImage(art, 0, 0, w, h);
        setSize({ w, h });
      } catch {
        if (!cancelled) setError("Nie udało się otworzyć obrazka. Spróbuj jeszcze raz.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lineSrc, artSrc]);

  // Fit the picture into the free space, keeping its proportions.
  useEffect(() => {
    const el = areaRef.current;
    if (!el || !size) return;
    const fit = () => {
      const s = Math.min(el.clientWidth / size.w, el.clientHeight / size.h);
      setDisplay({ w: Math.floor(size.w * s), h: Math.floor(size.h * s) });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size]);

  const ctx = () => paintRef.current!.getContext("2d", { willReadFrequently: true })!;

  const pushUndo = useCallback(() => {
    if (!size) return;
    undoRef.current.push(ctx().getImageData(0, 0, size.w, size.h));
    if (undoRef.current.length > MAX_UNDO) undoRef.current.shift();
    setUndoCount(undoRef.current.length);
    setDirty(true);
    setNote("");
  }, [size]);

  function undo() {
    const last = undoRef.current.pop();
    if (last) ctx().putImageData(last, 0, 0);
    setUndoCount(undoRef.current.length);
  }

  function clearAll() {
    if (!size || !window.confirm("Zacząć od nowa? Wszystkie kolory znikną.")) return;
    pushUndo();
    const c = ctx();
    c.fillStyle = "#fff";
    c.fillRect(0, 0, size.w, size.h);
  }

  function toCanvas(e: React.PointerEvent) {
    const rect = paintRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * size!.w) / rect.width,
      y: ((e.clientY - rect.top) * size!.h) / rect.height,
    };
  }

  function stroke(from: { x: number; y: number }, to: { x: number; y: number }) {
    const c = ctx();
    c.strokeStyle = tool === "eraser" ? "#fff" : color;
    c.lineWidth = brush.px;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(from.x, from.y);
    c.lineTo(to.x, to.y);
    c.stroke();
  }

  function onDown(e: React.PointerEvent) {
    if (!size || strokeRef.current) return;
    const p = toCanvas(e);
    if (tool === "fill") {
      const walls = wallsRef.current;
      if (!walls) return;
      pushUndo();
      const c = ctx();
      const img = c.getImageData(0, 0, size.w, size.h);
      if (floodFill(img.data, walls, size.w, size.h, p.x, p.y, hexToRgb(color))) c.putImageData(img, 0, 0);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    pushUndo();
    strokeRef.current = { id: e.pointerId, ...p };
    stroke(p, p);
  }

  function onMove(e: React.PointerEvent) {
    const s = strokeRef.current;
    if (!s || s.id !== e.pointerId) return;
    const p = toCanvas(e);
    stroke(s, p);
    strokeRef.current = { id: s.id, ...p };
  }

  function onUp(e: React.PointerEvent) {
    if (strokeRef.current?.id === e.pointerId) strokeRef.current = null;
  }

  /** Paint layer + line art on top, as one PNG. */
  async function exportPng(): Promise<Blob> {
    const out = document.createElement("canvas");
    out.width = size!.w;
    out.height = size!.h;
    const o = out.getContext("2d")!;
    o.drawImage(paintRef.current!, 0, 0);
    o.globalCompositeOperation = "multiply";
    o.drawImage(lineRef.current!, 0, 0);
    return new Promise((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error("png"))), "image/png"));
  }

  async function save(): Promise<boolean> {
    if (!size || saving) return false;
    setSaving(true);
    setError("");
    try {
      const form = new FormData();
      form.set("image", await exportPng(), "praca.png");
      form.set("kid_id", kid.id);
      if (artworkId) form.set("artwork_id", artworkId);
      if (pageId) form.set("page_id", pageId);
      form.set("title", title);
      const res = await fetch("/api/artworks", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (!artworkId) {
        setArtworkId(data.id);
        window.history.replaceState(null, "", `/dziecko/${kid.id}/koloruj?praca=${data.id}`);
      }
      setDirty(false);
      setNote("Zapisane w Twojej galerii! ⭐");
      return true;
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Nie udało się zapisać. Spróbuj jeszcze raz.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function goBack() {
    if (dirty && !(await save())) return;
    router.push(`/dziecko/${kid.id}`);
    router.refresh();
  }

  const toolBtn = (t: Tool, icon: string, label: string) => (
    <button
      onClick={() => setTool(t)}
      aria-label={label}
      aria-pressed={tool === t}
      className={`grid h-14 w-14 place-items-center rounded-2xl text-3xl transition ${tool === t ? "bg-grape text-white shadow-lg" : "bg-paper shadow"}`}
    >
      {icon}
    </button>
  );

  return (
    <main className="flex h-dvh flex-col overflow-hidden select-none" style={{ background: `linear-gradient(180deg, ${kid.color}33 0%, #fff8ee 50%)` }}>
      <header className="flex items-center justify-between gap-2 px-3 py-2 sm:px-5">
        <button onClick={goBack} disabled={saving} className="rounded-full bg-paper px-4 py-2 text-base font-bold shadow">← Wróć</button>
        <div className="flex items-center gap-2">
          <button onClick={undo} disabled={!undoCount} aria-label="Cofnij" className="h-12 rounded-full bg-paper px-4 text-xl font-bold shadow disabled:opacity-40">↩︎</button>
          <button onClick={clearAll} aria-label="Wyczyść" className="h-12 rounded-full bg-paper px-4 text-xl shadow">🗑️</button>
          <button onClick={save} disabled={saving || !size} className="btn-primary h-12 text-lg">{saving ? "Zapisuję…" : "💾 Zapisz"}</button>
        </div>
      </header>

      {(note || error) && (
        <p className={`mx-auto rounded-full px-4 py-1 text-sm font-bold ${error ? "bg-berry text-white" : "bg-mint-soft text-ink"}`}>{error || note}</p>
      )}

      <div ref={areaRef} className="relative grid min-h-0 flex-1 place-items-center p-2">
        {!size && !error && <p className="absolute text-2xl font-black text-grape">Szykuję kredki…</p>}
        <div
          className="relative overflow-hidden rounded-2xl bg-white shadow-xl"
          style={{ width: display.w || 1, height: display.h || 1, visibility: size ? "visible" : "hidden" }}
        >
          <canvas
            ref={paintRef}
            className="absolute inset-0 h-full w-full"
            style={{ touchAction: "none" }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          />
          <canvas ref={lineRef} className="pointer-events-none absolute inset-0 h-full w-full" style={{ mixBlendMode: "multiply" }} />
        </div>
      </div>

      <footer className="grid gap-2 bg-paper/80 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-4px_12px_rgba(0,0,0,0.06)]">
        <div className="flex items-center justify-center gap-2">
          {toolBtn("fill", "🪣", "Wypełnij kolorem")}
          {toolBtn("brush", "🖌️", "Pędzel")}
          {toolBtn("eraser", "🧽", "Gumka")}
          {tool !== "fill" && (
            <div className="ml-2 flex items-center gap-1 rounded-2xl bg-paper p-1 shadow">
              {SIZES.map((s) => (
                <button key={s.id} onClick={() => setBrush(s)} aria-label={`Grubość ${s.id}`} className={`grid h-12 w-12 place-items-center rounded-xl ${brush.id === s.id ? "bg-grape-soft ring-2 ring-grape" : ""}`}>
                  <span className="rounded-full bg-ink" style={{ width: s.dot, height: s.dot }} />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="mx-auto flex max-w-3xl flex-wrap justify-center gap-2 pb-1">
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => {
                setColor(c);
                if (tool === "eraser") setTool("fill");
              }}
              aria-label={`Kolor ${c}`}
              className={`h-10 w-10 shrink-0 rounded-full sm:h-11 sm:w-11 border-2 border-white shadow transition ${color === c && tool !== "eraser" ? "scale-110 ring-4 ring-ink/40" : ""}`}
              style={{ background: c }}
            />
          ))}
        </div>
      </footer>
    </main>
  );
}
