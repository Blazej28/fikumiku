import Link from "next/link";
import { getStore, requireUser } from "@/lib/auth";
import ArtActions from "./ArtActions";

export default async function GalleryPage() {
  const store = await getStore(await requireUser());
  const [kids, arts] = await Promise.all([store.listKids(), store.listArtworks({ limit: 300 })]);
  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-3xl font-black">Galeria prac</h1>
        <p className="text-muted">Kolorowanki, które dzieci pokolorowały palcem na tablecie albo myszką. Dziecko zaczyna w trybie dziecka: po narysowaniu obrazka wybiera „Koloruj tutaj”.</p>
      </div>
      {kids.map((k) => {
        const mine = arts.filter((a) => a.kid_id === k.id);
        return (
          <section key={k.id} className="grid gap-3">
            <h2 className="flex items-center gap-2 text-xl font-black">
              <span className="grid h-9 w-9 place-items-center rounded-xl text-xl" style={{ background: k.color + "40" }}>{k.avatar}</span>
              {k.name} <span className="text-base font-bold text-muted">({mine.length})</span>
            </h2>
            {mine.length ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {mine.map((a) => {
                  const src = `/api/files/${a.image_path}?v=${encodeURIComponent(a.updated_at)}`;
                  return (
                    <div key={a.id} className="card overflow-hidden p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`${src}&w=400`} alt={a.title} className="aspect-[210/297] w-full rounded-2xl bg-white object-contain" />
                      <p className="mt-2 truncate px-1 text-sm font-bold">{a.title || "Bez tytułu"}</p>
                      <p className="px-1 text-xs text-muted">{new Date(a.updated_at).toLocaleDateString("pl-PL")}</p>
                      <ArtActions id={a.id} src={src} />
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted">
                Jeszcze nic. <Link href={`/dziecko/${k.id}`} className="font-bold text-grape underline">Otwórz tryb dziecka</Link>, narysuj obrazek z Fiku i wybierz „Koloruj tutaj”.
              </p>
            )}
          </section>
        );
      })}
      {!kids.length && <p className="text-muted">Najpierw dodaj profil dziecka w zakładce Dzieci.</p>}
    </div>
  );
}
