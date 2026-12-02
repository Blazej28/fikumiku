"use client";
import { useState } from "react";
import type { Kid } from "@/lib/types";

// "Bohater dziecka": the child as a cartoon character that appears in their colouring pages.
export default function HeroEditor({ kid, onChange }: { kid: Kid; onChange: (hero: { hero: string | null; hero_pl: string | null }) => void }) {
  const [open, setOpen] = useState(false);
  const [consent, setConsent] = useState(false);
  const [text, setText] = useState(kid.hero_pl ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(body: FormData | string) {
    setBusy(true);
    setError("");
    const res = await fetch(`/api/kids/${kid.id}/hero`, {
      method: "POST",
      body,
      headers: typeof body === "string" ? { "Content-Type": "application/json" } : undefined,
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error);
    setText(data.hero_pl);
    onChange(data);
    setOpen(false);
  }

  function fromPhoto(file: File | undefined) {
    if (!file) return;
    const form = new FormData();
    form.set("photo", file);
    form.set("consent", consent ? "1" : "0");
    send(form);
  }

  async function remove() {
    if (!window.confirm(`Usunąć bohatera ${kid.name}? Nowe kolorowanki będą bez ${kid.name}.`)) return;
    await fetch(`/api/kids/${kid.id}/hero`, { method: "DELETE" });
    setText("");
    onChange({ hero: null, hero_pl: null });
  }

  if (!open) {
    return kid.hero ? (
      <div className="mt-4 rounded-2xl bg-cream p-3 text-sm">
        <p className="font-bold">🦸 {kid.name} jako bohater</p>
        <p className="text-muted">{kid.hero_pl}</p>
        <div className="mt-1 flex gap-3 text-xs font-bold">
          <button onClick={() => setOpen(true)} className="text-grape">Zmień</button>
          <button onClick={remove} className="text-muted underline">Usuń</button>
        </div>
      </div>
    ) : (
      <button onClick={() => setOpen(true)} className="mt-4 w-full rounded-2xl border-2 border-dashed border-grape/40 p-3 text-left text-sm font-bold text-grape hover:bg-grape-soft">
        🦸 Dodaj bohatera: {kid.name} w kolorowankach
        <span className="block font-normal text-muted">np. „{kid.name} i dinozaury”, ze zdjęcia albo z Twojego opisu</span>
      </button>
    );
  }

  return (
    <div className="mt-4 grid gap-3 rounded-2xl bg-cream p-4 text-sm">
      <p className="font-black">🦸 {kid.name} jako bohater kolorowanek</p>
      <div className="grid gap-2 rounded-xl bg-paper p-3">
        <p className="font-bold">Ze zdjęcia</p>
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-grape" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            Jestem rodzicem lub opiekunem {kid.name} i zgadzam się na jednorazowe przetworzenie zdjęcia przez AI (Anthropic).
            <span className="text-muted"> Zdjęcie nie jest nigdzie zapisywane: Fiku zapamiętuje tylko krótki opis wyglądu (np. „krótkie kręcone włosy, okulary”), bez imienia i twarzy. Opis możesz zmienić albo usunąć w każdej chwili.</span>
          </span>
        </label>
        <label className={`btn-soft cursor-pointer justify-self-start ${!consent || busy ? "pointer-events-none opacity-50" : ""}`}>
          📷 {busy ? "Fiku patrzy…" : "Wybierz zdjęcie"}
          <input type="file" accept="image/*" className="hidden" disabled={!consent || busy} onChange={(e) => fromPhoto(e.target.files?.[0])} />
        </label>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(JSON.stringify({ hero_pl: text }));
        }}
        className="grid gap-2 rounded-xl bg-paper p-3"
      >
        <label className="font-bold" htmlFor={`hero-${kid.id}`}>Albo opisz sama</label>
        <textarea id={`hero-${kid.id}`} className="input min-h-16" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder="np. dziewczynka, długie warkocze, okulary, lubi sukienki w kropki" />
        <button className="btn-primary justify-self-start px-4 py-2" disabled={busy || text.trim().length < 3}>Zapisz opis</button>
      </form>
      {error && <p className="font-bold text-berry">{error}</p>}
      <button onClick={() => setOpen(false)} className="justify-self-start text-xs text-muted underline">Anuluj</button>
    </div>
  );
}
