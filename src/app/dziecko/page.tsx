import Link from "next/link";
import Fiku from "@/components/Fiku";
import { getStore, requireUser } from "@/lib/auth";

export default async function PickKid() {
  const store = await getStore(await requireUser());
  const kids = await store.listKids();
  return (
    <main className="grid min-h-dvh place-items-center bg-gradient-to-b from-sun/40 to-cream px-4 py-10">
      <div className="grid w-full max-w-3xl justify-items-center gap-8 text-center">
        <Fiku mood="talking" size={120} />
        <h1 className="text-4xl font-black sm:text-5xl">Kto dziś rysuje z Fiku?</h1>
        {kids.length ? (
          <div className="flex flex-wrap justify-center gap-5">
            {kids.map((k) => (
              <Link key={k.id} href={`/dziecko/${k.id}`} className="grid w-40 justify-items-center gap-2 rounded-[2rem] bg-paper p-5 shadow-[0_6px_0_var(--color-line)] transition hover:-translate-y-1">
                <span className="grid h-24 w-24 place-items-center rounded-full text-6xl" style={{ background: k.color + "55" }}>{k.avatar}</span>
                <span className="text-2xl font-black">{k.name}</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="card p-6">
            <p>Najpierw dodaj profil dziecka w panelu.</p>
            <Link href="/panel/dzieci" className="btn-primary mt-4">Dodaj dziecko</Link>
          </div>
        )}
        <Link href="/panel" className="text-sm text-muted underline">Wróć do panelu rodzica</Link>
      </div>
    </main>
  );
}
