import { requireUser } from "@/lib/auth";
import { getMailbox } from "@/lib/mailbox";
import { supabaseEnabled } from "@/lib/config";
import { supabaseServer } from "@/lib/supabase/server";
import { listInbox, photoLimit } from "@/lib/photoInbox";
import PhotoTab from "./PhotoTab";
import FamilyInbox from "./FamilyInbox";

export const metadata = { title: "Kolorowanki z Twoich zdjęć" };
export const dynamic = "force-dynamic";

export default async function Photos() {
  const user = await requireUser();
  const mailbox = await getMailbox(user);
  const sb = supabaseEnabled() ? await supabaseServer() : null;
  const limit = sb ? await photoLimit(sb) : 0;
  const inbox = sb ? await listInbox(sb, user.id, limit).catch(() => []) : [];
  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-3xl font-black">📸 Kolorowanki z Twoich zdjęć</h1>
        <p className="mt-1 max-w-2xl text-muted">
          Zdjęcie z wakacji, ulubiony piesek, urodziny babci? Fiku zamieni je w kolorowankę z wyraźnymi konturami, gotową do druku. Dziecko pokoloruje własne wspomnienia. Zdjęcia zamienione tu od razu w kolorowankę nie są zapisywane. Zdjęcia od rodziny i te dodane do bajek czekają poniżej, dopóki ich nie usuniesz.
        </p>
      </div>
      <PhotoTab mailbox={mailbox} email={user.email} />
      {sb && <FamilyInbox initial={inbox} limit={limit} myEmail={user.email ?? ""} hasMailbox={Boolean(mailbox)} />}
    </div>
  );
}
