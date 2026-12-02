import { withUser, json, fail } from "@/lib/api";
import { supabaseServer } from "@/lib/supabase/server";
import sharp from "sharp";
import { inboxFile } from "@/lib/photoInbox";

// A photo from the family inbox: GET shows it (?w=400 thumbnail), DELETE removes it.
export const GET = withUser<{ id: string }>(async (req, { store }, { id }) => {
  if (!/^[0-9a-f-]{36}$/.test(id)) return fail("Zła ścieżka.");
  const data = await store.getImage(inboxFile(id));
  if (!data) return fail("Nie znaleziono.", 404);
  const w = Number(new URL(req.url).searchParams.get("w"));
  const body = w > 0 && w <= 1200 ? await sharp(data).resize({ width: w }).jpeg({ quality: 80 }).toBuffer() : data;
  return new Response(new Uint8Array(body), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" },
  });
});

export const DELETE = withUser<{ id: string }>(async (_req, { user, store }, { id }) => {
  if (!/^[0-9a-f-]{36}$/.test(id)) return fail("Zła ścieżka.");
  const sb = await supabaseServer();
  await sb.from("fk_photos").delete().eq("id", id).eq("user_id", user.id);
  await store.deleteImages([inboxFile(id)]);
  return json({ ok: true });
});
