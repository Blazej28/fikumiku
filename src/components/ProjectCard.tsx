import Link from "next/link";
import type { Kid, Page, Project } from "@/lib/types";
import { getStyle } from "@/lib/styles";
import { formatInfo } from "@/lib/formats";

type P = Project & { cover: Page | null; pageCount: number };

export function StatusBadge({ status }: { status: "done" | "working" | "error" | "empty" }) {
  const map = {
    done: ["Gotowe", "bg-mint-soft text-mint"],
    working: ["W trakcie", "bg-sun/30 text-ink"],
    error: ["Błąd", "bg-berry/10 text-berry"],
    empty: ["Szkic", "bg-cream text-muted"],
  } as const;
  const [label, cls] = map[status];
  return <span className={`rounded-full px-3 py-1 text-xs font-bold ${cls}`}>{label}</span>;
}

export default function ProjectCard({ p, kid }: { p: P; kid?: Kid }) {
  const style = getStyle(p.style_id);
  const status = p.cover ? "done" : "empty";
  const isBook = p.source === "book";
  const thumb = isBook ? `/api/books/${p.id}/svg?page=0&v=${encodeURIComponent(p.title + p.pageCount)}` : p.cover?.image_path ? `/api/files/${p.cover.image_path}?w=240` : null;
  return (
    <div className="card flex gap-4 overflow-hidden p-3 transition hover:border-grape">
      <Link href={`/panel/projekty/${p.id}`} className="grid h-32 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-white">
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" className="h-full w-full object-contain" />
        ) : (
          <span className="text-3xl">{style.emoji}</span>
        )}
      </Link>
      <div className="min-w-0 flex-1 py-1">
        <div className="flex flex-wrap items-center gap-2">
          {isBook ? (
            <span className="rounded-full bg-mint-soft px-3 py-1 text-xs font-bold text-mint">🧩 Activity book</span>
          ) : (
            <span className="rounded-full bg-grape-soft px-3 py-1 text-xs font-bold text-grape">{style.emoji} {style.name}</span>
          )}
          <StatusBadge status={status} />
          {kid && <span className="rounded-full px-3 py-1 text-xs font-bold" style={{ background: kid.color + "33" }}>{kid.avatar} {kid.name}</span>}
        </div>
        <Link href={`/panel/projekty/${p.id}`} className="mt-2 block truncate text-lg font-black hover:text-grape">{p.title}</Link>
        <p className="text-sm text-muted">
          {p.pageCount} {p.pageCount === 1 ? "strona" : p.pageCount < 5 ? "strony" : "stron"} · {formatInfo(p.format).label.split(" (")[0]} · {new Date(p.created_at).toLocaleDateString("pl-PL")}
        </p>
        {p.cover && (
          <a href={`/api/projects/${p.id}/pdf`} className="mt-2 inline-block text-sm font-bold text-orange underline">Pobierz PDF</a>
        )}
      </div>
    </div>
  );
}
