import { requireUser } from "@/lib/auth";
import { getMailbox } from "@/lib/mailbox";
import { supabaseEnabled } from "@/lib/config";
import { supabaseServer } from "@/lib/supabase/server";
import { listInbox } from "@/lib/photoInbox";
import PhotoTab from "./PhotoTab";
import FamilyInbox from "./FamilyInbox";

export const metadata = { title: "Kolorowanki z Twoich zdjęć" };
export const dynamic = "force-dynamic";

export default async function Photos() {
  const user = await requireUser();
  const mailbox = await getMailbox(user);
  const inbox = supabaseEnabled() ? await listInbox(await supabaseServer(), user.id).catch(() => []) : [];
  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-3xl font-black">📸 Kolorowanki z Twoich zdjęć</h1>
        <p className="mt-1 max-w-2xl text-muted">
          Zdjęcie z wakacji, ulubiony piesek, urodziny babci? Fiku zamieni je w kolorowankę z wyraźnymi konturami, gotową do druku. Dziecko pokoloruje własne wspomnienia. Twoich własnych zdjęć nie zapisujemy, a zdjęcia od rodziny czekają tu najwyżej 30 dni.
        </p>
      </div>
      <PhotoTab mailbox={mailbox} email={user.email} />
      {mailbox && <FamilyInbox initial={inbox} />}
    </div>
  );
}
