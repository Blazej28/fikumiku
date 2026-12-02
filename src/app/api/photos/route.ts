import { withUser, json, fail } from "@/lib/api";
import { supabaseEnabled } from "@/lib/config";
import { supabaseServer } from "@/lib/supabase/server";
import { fundsProblem } from "@/lib/billing";
import { MAX_PHOTOS, MAX_PHOTO_BYTES, PHOTOS_PER_DAY, makePhotoBook, parseOrientation, photosLeftToday } from "@/lib/photoBook";

export const maxDuration = 300;

// Upload in the photo tab: same as e-mailing photos, but the result opens right away.
export const POST = withUser(async (req, { user, store }) => {
  if (!supabaseEnabled()) return fail("Kolorowanki ze zdjęć działają tylko na stronie z bazą danych.");
  const form = await req.formData();
  const files = form.getAll("photos").filter((f): f is File => f instanceof File && f.type.startsWith("image/") && f.size > 0 && f.size <= MAX_PHOTO_BYTES);
  if (!files.length) return fail("Wybierz zdjęcie JPG lub PNG.");
  const sb = await supabaseServer();
  const left = await photosLeftToday(sb, user.id);
  if (left <= 0) return fail(`Na dziś to już limit (${PHOTOS_PER_DAY} zdjęć na dobę). Wróć jutro!`, 429);
  const chosen = files.slice(0, Math.min(MAX_PHOTOS, left));
  const noFunds = await fundsProblem({ pages: chosen.length });
  if (noFunds && !(await store.isAdmin())) return fail(noFunds, 402);
  const title = String(form.get("title") ?? "").trim();
  const out = await makePhotoBook(
    sb,
    store,
    user.id,
    chosen.map((f) => ({ name: f.name || "zdjęcie", load: async () => Buffer.from(await f.arrayBuffer()) })),
    title,
    parseOrientation(form.get("orientation")),
  );
  return json(out);
});
