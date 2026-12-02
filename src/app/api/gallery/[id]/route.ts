import { withUser, json, fail } from "@/lib/api";
import { supabaseServer } from "@/lib/supabase/server";

export const PATCH = withUser<{ id: string }>(async (req, { store }, { id }) => {
  const b = await req.json();
  const patch: Record<string, unknown> = {};
  if (typeof b.caption === "string") patch.caption = b.caption.trim().slice(0, 80);
  if (typeof b.taken_on === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.taken_on)) patch.taken_on = b.taken_on;
  if ("kid_id" in b) patch.kid_id = b.kid_id ? (await store.getKid(String(b.kid_id)))?.id ?? null : null;
  const sb = await supabaseServer();
  const { data, error } = await sb.from("fk_gallery").update(patch).eq("id", id).select().maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return fail("Nie znaleziono.", 404);
  return json(data);
});

export const DELETE = withUser<{ id: string }>(async (_req, { store }, { id }) => {
  const sb = await supabaseServer();
  const { data } = await sb.from("fk_gallery").select("image_path").eq("id", id).maybeSingle();
  if (!data) return fail("Nie znaleziono.", 404);
  await sb.from("fk_gallery").delete().eq("id", id);
  await store.deleteImages([data.image_path]).catch(() => undefined);
  return json({ ok: true });
});
