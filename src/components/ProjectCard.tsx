import Link from "next/link";
import type { Kid, Page, Project } from "@/lib/types";
import { getStyle } from "@/lib/styles";
import { formatInfo } from "@/lib/formats";
import Icon from "./Icon";

type P = Project & { cover: Page | null; pageCount: number };

export function StatusBadge({ status }: { status: "done" | "working" | "error" | "empty" }) {
  const map = {
    done: ["Gotowe", "bg-mint-soft text-[#1a9c90]", "bg-mint"],
    working: ["W trakcie", "bg-sun/25 text-ink", "bg-sun"],
    error: ["Błąd", "bg-berry/10 text-berry", "bg-berry"],
    empty: ["Szkic", "bg-cream-deep text-muted", "bg-muted/50"],
  } as const;
  const [label, cls, dot] = map[status];
  return (
    <span className={`chip ${cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

export default function ProjectCard({ p, kid }: { p: P; kid?: Kid }) {
  const style = getStyle(p.style_id);
  const status = p.cover ? "done" : "empty";
  const isBook = p.source === "book";
  const thumb = isBook ? `/api/books/${p.id}/svg?page=0&v=${encodeURIComponent(p.title + p.pageCount)}` : p.cover?.image_path ? `/api/files/${p.cover.image_path}?w=360` : null;
  const fmt = formatInfo(p.format);
  const wide = fmt.widthIn > fmt.heightIn;
  const sheet = wide ? { aspectRatio: `${fmt.widthIn} / ${fmt.heightIn}`, width: "74%" } : { aspectRatio: `${fmt.widthIn} / ${fmt.heightIn}`, height: "80%" };
  return (
    <article className="card card-hover group flex flex-col overflow-hidden p-2.5">
      <Link
        href={`/panel/projekty/${p.id}`}
        className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-[1.35rem] bg-cream-deep/60"
        aria-label={p.title}
      >
        {/* a little stack of pages behind the cover */}
        <span aria-hidden style={sheet} className={`absolute translate-x-2 rotate-[5deg] rounded-md bg-white/70 shadow-sm transition duration-500 group-hover:rotate-[8deg]`} />
        <span style={sheet} className={`relative overflow-hidden rounded-md bg-white shadow-[0_6px_16px_-6px_rgb(60_40_20/0.25)] ring-1 ring-black/5 transition duration-500 ease-[var(--ease-out-soft)] group-hover:-translate-y-1 group-hover:-rotate-1`}>
          {thumb ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumb} alt="" loading="lazy" className="h-full w-full object-contain" />
          ) : (
            <span className="grid h-full w-full place-items-center text-muted/40">
              <Icon name="pencil" size={28} />
            </span>
          )}
        </span>
        <span className="absolute left-3 top-3"><StatusBadge status={status} /></span>
      </Link>
      <div className="flex min-w-0 flex-1 flex-col px-2.5 pb-1.5 pt-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {isBook ? (
            <span className="chip bg-mint-soft text-[#1a9c90]"><Icon name="puzzle" size={13} strokeWidth={2} /> Activity book</span>
          ) : (
            <span className="chip bg-grape-soft text-grape"><Icon name="palette" size={13} strokeWidth={2} /> {style.name}</span>
          )}
          {p.options?.demo && <span className="chip bg-sun/25 text-ink" title="Przykład na start. Możesz go usunąć.">Przykład</span>}
          {kid && <span className="chip" style={{ background: kid.color + "2e" }}>{kid.avatar} {kid.name}</span>}
        </div>
        <Link href={`/panel/projekty/${p.id}`} className="mt-2.5 block truncate font-display text-lg font-semibold transition group-hover:text-grape">{p.title}</Link>
        <p className="mt-0.5 text-sm text-muted">
          {p.pageCount} {p.pageCount === 1 ? "strona" : p.pageCount < 5 ? "strony" : "stron"} · {fmt.label.split(" (")[0]} · {new Date(p.created_at).toLocaleDateString("pl-PL")}
        </p>
        {p.cover && (
          <a href={`/api/projects/${p.id}/pdf`} className="mt-3 inline-flex items-center gap-1.5 self-start rounded-full bg-orange-soft px-3 py-1.5 text-sm font-bold text-orange-dark transition hover:bg-orange hover:text-white">
            <Icon name="download" size={15} strokeWidth={2.2} /> Pobierz PDF
          </a>
        )}
      </div>
    </article>
  );
}
