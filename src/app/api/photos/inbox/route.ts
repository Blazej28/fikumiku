import { withUser, json, fail } from "@/lib/api";
import { supabaseEnabled } from "@/lib/config";
import { supabaseServer } from "@/lib/supabase/server";
import { MAX_PHOTOS, PHOTOS_PER_DAY, makePhotoBook, parseOrientation, photosLeftToday } from "@/lib/photoBook";
import { inboxFile } from "@/lib/photoInbox";
import { fundsProblem } from "@/lib/billing";

export const maxDuration = 300;

// The mom picks photos sent by family and turns them into a coloring book.
export const POST = withUser(async (req, { user, store }) => {
  if (!supabaseEnabled()) return fail("Ta funkcja działa tylko na stronie z bazą danych.");
  const b = (await req.json().catch(() => ({}))) as { ids?: unknown; title?: unknown; orientation?: unknown };
  const ids = Array.isArray(b.ids) ? b.ids.filter((x): x is string => typeof x === "string").slice(0, MAX_PHOTOS) : [];
  if (!ids.length) return fail("Zaznacz zdjęcia.");
  const sb = await supabaseServer();
  const { data: rows } = await sb.from("fk_photos").select("id, filename").eq("user_id", user.id).in("id", ids);
  if (!rows?.length) return fail("Nie znalazłem tych zdjęć. Mogły już wygasnąć.", 404);
  const left = await photosLeftToday(sb, user.id);
  if (left <= 0) return fail(`Na dziś to już limit (${PHOTOS_PER_DAY} zdjęć na dobę). Wróć jutro!`, 429);
  const chosen = rows.slice(0, left);
  const noFunds = await fundsProblem({ pages: chosen.length });
  if (noFunds && !(await store.isAdmin())) return fail(noFunds, 402);
  const out = await makePhotoBook(
    sb,
    store,
    user.id,
    chosen.map((r) => ({
      name: r.filename || "zdjęcie",
      load: async () => {
        const data = await store.getImage(inboxFile(r.id));
        if (!data) throw new Error("Zdjęcie wygasło albo zostało usunięte.");
        return data;
      },
    })),
    String(b.title ?? "").trim(),
    parseOrientation(b.orientation),
  );
  await sb.from("fk_photos").update({ used_project_id: out.projectId }).in("id", chosen.map((r) => r.id));
  return json(out);
});
