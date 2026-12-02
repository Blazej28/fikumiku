"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

// Phones take big photos; shrink them in the browser so the upload stays small.
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((ok, bad) => canvas.toBlob((b) => (b ? ok(b) : bad(new Error("toBlob"))), "image/jpeg", 0.88));
  } catch {
    return file;
  }
}

export default function PhotoTab({ mailbox, email }: { mailbox: string | null; email: string }) {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [title, setTitle] = useState("");
  const [orientation, setOrientation] = useState<"auto" | "pionowo" | "poziomo">("auto");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setSending(true);
    setSent("");
    try {
      const res = await fetch("/api/photos/start", { method: "POST" });
      const data: { error?: string } = await res.json();
      setSent(res.ok ? `Wysłane! Sprawdź skrzynkę ${email} i odpisz na maila ze zdjęciem.` : data.error ?? "Nie udało się wysłać.");
    } catch {
      setSent("Nie udało się wysłać. Spróbuj jeszcze raz.");
    } finally {
      setSending(false);
    }
  }

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!files.length) return setError("Wybierz zdjęcie.");
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      for (const f of files.slice(0, 3)) form.append("photos", await shrink(f), f.name.replace(/\.\w+$/, "") + ".jpg");
      form.append("title", title);
      form.append("orientation", orientation);
      const res = await fetch("/api/photos", { method: "POST", body: form });
      const data: { projectId?: string; done?: number; error?: string } = await res.json();
      if (!res.ok || !data.projectId) return setError(data.error ?? "Nie udało się. Spróbuj jeszcze raz.");
      router.push(`/panel/projekty/${data.projectId}`);
    } catch {
      setError("Nie udało się. Spróbuj jeszcze raz.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="card grid content-start gap-3 p-6">
        <h2 className="text-xl font-black">✉️ Wysyłaj zdjęcia mailem</h2>
        <p className="text-muted">Kliknij „Włącz”, a dostaniesz od nas maila. Wystarczy na niego odpisać i dołączyć zdjęcie. Od tej pory możesz wysyłać zdjęcia, kiedy chcesz, prosto z telefonu.</p>
        {mailbox && (
          <div>
            <p className="text-sm font-bold">Twój osobisty adres do zdjęć:</p>
            <p className="select-all break-all rounded-2xl bg-cream px-4 py-2 text-lg font-black">{mailbox}</p>
            <p className="mt-2 text-sm text-muted">Możesz podać ten adres cioci, babci czy znajomym. Zdjęcia od nich trafią niżej do „Zdjęć od rodziny”, a Ty wybierzesz, z których zrobić kolorowanki. Zdjęcia wysłane z Twojego adresu ({email}) Fiku rysuje od razu.</p>
          </div>
        )}
        <button onClick={start} disabled={sending || !mailbox} className="btn-primary justify-self-start">{sending ? "Wysyłam…" : "Włącz – wyślij mi maila"}</button>
        {sent && <p className="text-sm font-bold text-grape">{sent}</p>}
        {!mailbox && <p className="text-sm text-muted">Ta funkcja będzie dostępna wkrótce.</p>}
      </div>

      <form onSubmit={upload} className="card grid content-start gap-3 p-6">
        <h2 className="text-xl font-black">⬆️ Albo wgraj zdjęcie tutaj</h2>
        <p className="text-muted">Do 3 zdjęć naraz. Rysowanie trwa około minuty.</p>
        <input type="file" accept="image/*" multiple className="input" onChange={(e) => setFiles([...(e.target.files ?? [])].slice(0, 3))} aria-label="Zdjęcia" />
        <input className="input" placeholder="Nazwa kolorowanki (opcjonalnie), np. Dom pod lasem" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Tytuł" />
        <select className="input" value={orientation} onChange={(e) => setOrientation(e.target.value as "auto" | "pionowo" | "poziomo")} aria-label="Orientacja strony">
          <option value="auto">Orientacja: jak zdjęcie (automatycznie)</option>
          <option value="pionowo">Strona pionowa</option>
          <option value="poziomo">Strona pozioma (szerokie zdjęcia)</option>
        </select>
        <button className="btn-primary justify-self-start" disabled={busy || !files.length}>{busy ? "Fiku rysuje… (ok. minuty)" : "Zrób kolorowankę ✨"}</button>
        {error && <p className="text-sm font-bold text-berry">{error}</p>}
      </form>
    </div>
  );
}
