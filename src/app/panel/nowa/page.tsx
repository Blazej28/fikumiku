import { getStore, requireUser } from "@/lib/auth";
import { getSettings, pagePrice } from "@/lib/billing";
import Creator from "./Creator";

export default async function NewPage({ searchParams }: { searchParams: Promise<{ styl?: string; dziecko?: string }> }) {
  const sp = await searchParams;
  const store = await getStore(await requireUser());
  const settings = await getSettings();
  return (
    <Creator
      kids={await store.listKids()}
      initialStyle={sp.styl}
      initialKid={sp.dziecko}
      pricePerPage={settings.enabled ? pagePrice(settings) : null}
    />
  );
}
