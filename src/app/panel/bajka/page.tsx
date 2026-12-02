import { getStore, requireUser } from "@/lib/auth";
import { getMailbox } from "@/lib/mailbox";
import { supabaseEnabled } from "@/lib/config";
import { supabaseServer } from "@/lib/supabase/server";
import { listInbox } from "@/lib/photoInbox";
import StoryForm from "./StoryForm";

export const dynamic = "force-dynamic";

export default async function StoryPage({ searchParams }: { searchParams: Promise<{ dziecko?: string }> }) {
  const user = await requireUser();
  const store = await getStore(user);
  const { dziecko } = await searchParams;
  const [kids, mailbox, inbox] = await Promise.all([
    store.listKids(),
    getMailbox(user).catch(() => null),
    supabaseEnabled() ? listInbox(await supabaseServer(), user.id).catch(() => []) : Promise.resolve([]),
  ]);
  return <StoryForm kids={kids} initialKid={dziecko} mailbox={mailbox} inbox={inbox.map((p) => ({ id: p.id, from: p.from_email, name: p.filename }))} />;
}
