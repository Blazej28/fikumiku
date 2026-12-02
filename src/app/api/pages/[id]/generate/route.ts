import { withUser, json, fail } from "@/lib/api";
import { generatePage } from "@/lib/generate";
import { imageProviderReady } from "@/lib/config";
import { requireFunds } from "@/lib/billing";

export const maxDuration = 120;

export const POST = withUser<{ id: string }>(async (_req, { store }, { id }) => {
  if (!imageProviderReady()) return fail("Brakuje klucza API do modelu obrazów (zobacz Ustawienia).", 503);
  const page = await store.getPage(id);
  if (!page) return fail("Nie ma takiej strony.", 404);
  await requireFunds(1, () => store.isAdmin());
  const updated = await generatePage(store, page);
  return json(updated);
});
