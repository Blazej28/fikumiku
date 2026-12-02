import "server-only";
import { randomUUID } from "crypto";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";

// Photos e-mailed by family (anyone but the mom herself) wait here until the mom
// picks which ones to turn into coloring pages. They are deleted after INBOX_DAYS.

export const INBOX_DAYS = 30;
export const INBOX_PER_MAIL = 10;
export const INBOX_PER_DAY = Number(process.env.INBOX_PHOTOS_PER_DAY ?? 30);
const BUCKET = "fikumiku-obrazki";

export interface InboxPhoto {
  id: string;
  from_email: string;
  filename: string | null;
  used_project_id: string | null;
  created_at: string;
}

export const inboxFile = (id: string) => `inbox/${id}.jpg`;

/** Saves photos from a family member (service client). Returns how many were kept. */
export async function saveInboxPhotos(
  admin: SupabaseClient,
  userId: string,
  from: string,
  photos: { name: string; load: () => Promise<Buffer> }[],
): Promise<{ saved: number; limited: boolean }> {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await admin.from("fk_photos").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", since);
  const room = Math.max(INBOX_PER_DAY - (count ?? 0), 0);
  let saved = 0;
  for (const p of photos.slice(0, Math.min(INBOX_PER_MAIL, room))) {
    try {
      // Re-encode: smaller file, and EXIF (e.g. GPS position) is dropped.
      const jpg = await sharp(await p.load()).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
      const id = randomUUID();
      const up = await admin.storage.from(BUCKET).upload(`${userId}/${inboxFile(id)}`, jpg, { contentType: "image/jpeg" });
      if (up.error) throw new Error(up.error.message);
      const ins = await admin.from("fk_photos").insert({ id, user_id: userId, from_email: from.slice(0, 200), filename: p.name.slice(0, 200) });
      if (ins.error) throw new Error(ins.error.message);
      saved++;
    } catch (e) {
      console.error("inbox photo", e instanceof Error ? e.message : e);
    }
  }
  return { saved, limited: photos.length > saved && room < photos.length };
}

/** Removes photos older than INBOX_DAYS. Works with the mom's own session or the service client. */
export async function expireInbox(sb: SupabaseClient, userId: string) {
  const before = new Date(Date.now() - INBOX_DAYS * 24 * 3600 * 1000).toISOString();
  const { data } = await sb.from("fk_photos").select("id").eq("user_id", userId).lt("created_at", before);
  if (!data?.length) return;
  await sb.storage.from(BUCKET).remove(data.map((r) => `${userId}/${inboxFile(r.id)}`));
  await sb.from("fk_photos").delete().in("id", data.map((r) => r.id));
}

export async function listInbox(sb: SupabaseClient, userId: string): Promise<InboxPhoto[]> {
  await expireInbox(sb, userId).catch(() => undefined);
  const { data } = await sb
    .from("fk_photos")
    .select("id, from_email, filename, used_project_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  return (data ?? []) as InboxPhoto[];
}
