"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FORMATS, type Kid, type PageFormat } from "@/lib/types";

const IDEAS = ["Smok, który bał się ciemności", "Wyprawa na Księżyc", "Kotek szuka przyjaciela", "Urodziny w lesie", "Podwodne królestwo", "Pierwszy dzień w przedszkolu"];

const MAX_PHOTOS = 6;
type InboxPhoto = { id: string; from: string; name: string | null };

export default function StoryForm({ kids, initialKid, mailbox, inbox }: { kids: Kid[]; initialKid?: string; mailbox: string | null; inbox: InboxPhoto[] }) {
  const router = useRouter();
  const [kidId, setKidId] = useState(kids.find((k) => k.id === initialKid)?.id ?? kids[0]?.id ?? "");
  const [theme, setTheme] = useState("");
  const [pages, setPages] = useState(6);
  const [starKid, setStarKid] = useState(true);
  const [format, setFormat] = useState<PageFormat>("a4");
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const photoCount = files.length + picked.length;
  const [error, setError] = useState("");
  const kid = kids.find((k) => k.id === kidId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const body = { theme, pages, kid_id: kidId || null, star_kid: starKid && Boolean(kid), format };
    let res: Response;
    if (photoCount) {
      const fd = new FormData();
      fd.set("theme", theme);
      fd.set("pages", String(Math.max(pages, photoCount)));
      if (kidId) fd.set("kid_id", kidId);
      fd.set("star_kid", body.star_kid ? "1" : "0");
      fd.set("format", format);
      files.forEach((f) => fd.append("photos", f));
      picked.forEach((id) => fd.append("inbox_ids", id));
      res = await fetch("/api/stories", { method: "POST", body: fd });
    } else {
      res = await fetch("/api/stories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    }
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
        <div className="grid gap-3 rounded-2xl bg-cream p-4">
          <p className="font-bold">📷 Zdjęcia w bajce <span className="font-normal text-muted">(nieobowiązkowo, do {MAX_PHOTOS})</span></p>
          <p className="text-sm text-muted">Wakacje, piesek, urodziny babci? Pierwsze strony bajki powstaną z tych zdjęć (zamienionych w kolorowanki), a Fiku wplecie je w opowieść. Dodane zdjęcia zapisujemy w zakładce „Zdjęcia”, żeby można było użyć ich znowu (możesz je tam usunąć).</p>
          <label className={`btn-soft cursor-pointer justify-self-start ${photoCount >= MAX_PHOTOS ? "pointer-events-none opacity-50" : ""}`}>
            ⬆ Z pliku lub telefonu
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                // No filtering by type here: some phones/computers report photos (e.g. HEIC) without one.
                // The server opens every photo and says clearly when a format can't be used.
                const add = [...(e.target.files ?? [])].filter((f) => f.size > 0);
                setFiles((cur) => [...cur, ...add].slice(0, MAX_PHOTOS - picked.length));
                if (fileRef.current) fileRef.current.value = "";
              }}
            />
          </label>
          {files.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {files.map((f, i) => (
                <FileThumb key={`${f.name}-${i}`} file={f} index={i + 1} onRemove={() => setFiles(files.filter((_, j) => j !== i))} />
              ))}
            </div>
          )}
          {inbox.length > 0 && (
            <div className="grid gap-2">
              <p className="text-sm font-bold">Z Twoich zapisanych zdjęć (dodanych wcześniej i od rodziny)</p>
              <div className="flex flex-wrap gap-2">
                {inbox.map((p) => {
                  const on = picked.includes(p.id);
                  return (
                    <button
                      type="button"
                      key={p.id}
                      title={p.from}
                      aria-pressed={on}
                      disabled={!on && photoCount >= MAX_PHOTOS}
                      onClick={() => setPicked(on ? picked.filter((x) => x !== p.id) : [...picked, p.id])}
                      className={`relative h-20 w-20 overflow-hidden rounded-xl border-4 disabled:opacity-40 ${on ? "border-grape" : "border-paper"}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/photos/inbox/${p.id}?w=200`} alt={p.name ?? "zdjęcie"} className="h-full w-full object-cover" />
                      {on && <span className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-grape text-xs font-black text-white">{picked.indexOf(p.id) + 1 + files.length}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {mailbox && (
            <p className="text-sm text-muted">Rodzina może wysyłać zdjęcia na <span className="select-all font-bold text-ink">{mailbox}</span>; pojawią się tutaj.</p>
          )}
        </div>
        <p className="text-sm text-muted">Koszt jak za {Math.max(pages, photoCount)} kolorowanek. Po napisaniu bajki możesz poprawić tekst każdej strony.</p>
        {error && <p className="text-sm font-bold text-berry">{error}</p>}
        <button className="btn-primary justify-self-start" disabled={busy}>{busy ? "Fiku pisze bajkę…" : "✨ Napisz bajkę i narysuj"}</button>
      </section>
    </form>
  );
}

/** Preview of a chosen photo, so it is clear it will go into the story. */
function FileThumb({ file, index, onRemove }: { file: File; index: number; onRemove: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <span className="relative h-20 w-20 overflow-hidden rounded-xl border-4 border-grape bg-paper" title={file.name}>
      {url && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={file.name} className="h-full w-full object-cover" onError={() => setBroken(true)} />
      ) : (
        <span className="grid h-full place-items-center p-1 text-center text-[10px] leading-tight text-muted">{file.name}</span>
      )}
      <span className="absolute left-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-grape text-xs font-black text-white">{index}</span>
      <button type="button" aria-label="Usuń zdjęcie" onClick={onRemove} className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-paper font-black text-berry shadow">×</button>
    </span>
  );
}
