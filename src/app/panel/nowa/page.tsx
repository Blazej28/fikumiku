import { getStore, requireUser } from "@/lib/auth";
import { getPack } from "@/lib/packs";
import { getSettings, pagePrice } from "@/lib/billing";
import Creator from "./Creator";

export default async function NewPage({ searchParams }: { searchParams: Promise<{ styl?: string; dziecko?: string; pakiet?: string }> }) {
  const sp = await searchParams;
  const store = await getStore(await requireUser());
  const pack = getPack(sp.pakiet);
  const settings = await getSettings();
  return (
    <Creator
      key={pack?.id ?? "new"}
      kids={await store.listKids()}
      initialStyle={sp.styl}
      initialKid={sp.dziecko}
      pack={pack}
      pricePerPage={settings.enabled ? pagePrice(settings) : null}
    />
  );
}
