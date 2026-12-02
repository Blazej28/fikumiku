"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InboxPhoto } from "@/lib/photoInbox";

const CONTACT = "kontakt@fikumiku.studio";

const MAX = 3;

/** The mom's photo library (from family and from stories): she picks up to 3 and Fiku turns them into a coloring book. */
export default function FamilyInbox({ initial, limit, myEmail, hasMailbox }: { initial: InboxPhoto[]; limit: number; myEmail: string; hasMailbox: boolean }) {
  const router = useRouter();
  const [photos, setPhotos] = useState(initial);
  const [picked, setPicked] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [orientation, setOrientation] = useState<"auto" | "pionowo" | "poziomo">("auto");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < MAX ? [...p, id] : p));

  async function remove(id: string) {
    if (!window.confirm("Usunąć to zdjęcie?")) return;
    const res = await fetch(`/api/photos/inbox/${id}`, { method: "DELETE" });
    if (res.ok) {
      setPhotos((p) => p.filter((x) => x.id !== id));
      setPicked((p) => p.filter((x) => x !== id));
    }
  }

  async function draw() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/photos/inbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: picked, title, orientation }) });
      const data: { projectId?: string; error?: string } = await res.json();
      if (!res.ok || !data.projectId) return setError(data.error ?? "Nie udało się. Spróbuj jeszcze raz.");
      router.push(`/panel/projekty/${data.projectId}`);
    } catch {
      setError("Nie udało się. Spróbuj jeszcze raz.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card grid gap-4 p-6">
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-black">🖼️ Twoje zapisane zdjęcia</h2>
          {limit > 0 && (
            <span className={`text-sm font-bold ${photos.length >= limit ? "text-berry" : "text-muted"}`}>
              {photos.length} / {limit} zdjęć
            </span>
          )}
        </div>
        <p className="text-muted">
          Twoje zdjęcia, zdjęcia od bliskich (wysłane na Twój adres) i te dodane do bajek. Fiku nic z nich nie rysuje sam: zaznacz do {MAX} zdjęć i kliknij „Zrób kolorowankę”. Zdjęcia zostają tu, dopóki ich nie usuniesz.
        </p>
        {limit > 0 && photos.length >= limit && (
          <p className="mt-2 rounded-2xl bg-berry/10 p-3 text-sm font-bold text-berry">
            Osiągnięto limit {limit} zdjęć. Usuń niepotrzebne zdjęcia albo skontaktuj się z administracją: <a className="underline" href={`mailto:${CONTACT}`}>{CONTACT}</a>.
          </p>
        )}
      </div>
      {photos.length === 0 ? (
        <p className="rounded-2xl bg-cream p-4 text-sm text-muted">
          Na razie pusto. {hasMailbox ? "Podaj swój adres cioci albo babci, a ich zdjęcia pojawią się tutaj. " : ""}Zdjęcia dodane do bajki też tu trafią.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {photos.map((p) => {
              const on = picked.includes(p.id);
              return (
                <div key={p.id} className={`overflow-hidden rounded-2xl border-2 ${on ? "border-grape" : "border-line"}`}>
                  <button type="button" onClick={() => toggle(p.id)} className="relative block w-full" aria-pressed={on}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/photos/inbox/${p.id}?w=400`} alt={p.filename ?? "zdjęcie"} className="aspect-square w-full object-cover" loading="lazy" />
                    <span className={`absolute left-2 top-2 grid h-7 w-7 place-items-center rounded-full border-2 border-white text-sm font-black ${on ? "bg-grape text-white" : "bg-white/80"}`}>
                      {on ? "✓" : ""}
                    </span>
                    {p.used_project_id && <span className="absolute bottom-2 left-2 rounded-full bg-white/90 px-2 text-xs font-bold">już użyte</span>}
                  </button>
                  <div className="grid gap-1 p-2 text-xs">
                    <p className="truncate text-muted" title={p.from_email}>{p.from_email && p.from_email.toLowerCase() !== myEmail.toLowerCase() ? `od ${p.from_email}` : "dodane przez Ciebie"}</p>
                    <div className="flex justify-between">
                      <span className="text-muted">{new Date(p.created_at).toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}</span>
                      <button type="button" onClick={() => remove(p.id)} className="font-bold text-muted hover:text-berry">Usuń</button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input className="input max-w-xs" placeholder="Nazwa kolorowanki (opcjonalnie)" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Nazwa" />
            <select className="input max-w-xs" value={orientation} onChange={(e) => setOrientation(e.target.value as "auto" | "pionowo" | "poziomo")} aria-label="Orientacja strony">
              <option value="auto">Orientacja: jak zdjęcie (automatycznie)</option>
              <option value="pionowo">Strona pionowa</option>
              <option value="poziomo">Strona pozioma (szerokie zdjęcia)</option>
            </select>
            <button type="button" onClick={draw} disabled={busy || !picked.length} className="btn-primary">
              {busy ? "Fiku rysuje… (ok. minuty)" : `Zrób kolorowankę ✨${picked.length ? ` (${picked.length})` : ""}`}
            </button>
          </div>
          {error && <p className="text-sm font-bold text-berry">{error}</p>}
        </>
      )}
    </div>
  );
}
