import { getStore, requireUser } from "@/lib/auth";
import KidsManager from "./KidsManager";

export default async function KidsPage() {
  const store = await getStore(await requireUser());
  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-3xl font-black">Dzieci</h1>
        <p className="text-muted">Każde dziecko ma swój profil: Fiku dopasowuje rysunki do wieku, a dzienny limit pilnuje kosztów.</p>
      </div>
      <KidsManager initial={await store.listKids()} />
    </div>
  );
}
