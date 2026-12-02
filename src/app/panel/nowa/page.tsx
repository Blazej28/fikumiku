import { getStore, requireUser } from "@/lib/auth";
import Creator from "./Creator";

export default async function NewPage({ searchParams }: { searchParams: Promise<{ styl?: string; dziecko?: string }> }) {
  const sp = await searchParams;
  const store = await getStore(await requireUser());
  return <Creator kids={await store.listKids()} initialStyle={sp.styl} initialKid={sp.dziecko} />;
}
