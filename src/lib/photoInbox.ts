import "server-only";
import { randomUUID } from "crypto";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSettings } from "./billing";

// The mom's photo library: photos e-mailed by family, photos she e-mailed or uploaded
// herself for a coloring page, and photos she added to a story. They stay until she deletes them, up to photoLimit()
// photos per mom (superadmin sets it, 100 by default).

export const DEFAULT_PHOTO_LIMIT = 100;
export const CONTACT_EMAIL = "kontakt@fikumiku.studio";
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

/** How many photos one mom may keep (superadmin setting). */
export async function photoLimit(sb: SupabaseClient): Promise<number> {
  return (await getSettings(sb).catch(() => null))?.photo_limit ?? DEFAULT_PHOTO_LIMIT;
}

export async function countPhotos(sb: SupabaseClient, userId: string): Promise<number> {
  const { count } = await sb.from("fk_photos").select("id", { count: "exact", head: true }).eq("user_id", userId);
  return count ?? 0;
}

export const limitMessage = (limit: number) =>
  `Osiągnięto limit ${limit} zdjęć. Usuń niepotrzebne zdjęcia w zakładce „Zdjęcia” albo skontaktuj się z administracją: ${CONTACT_EMAIL}.`;

/**
 * Saves photos to the mom's library (her session or the service client).
 * `from` is who sent them (her own e-mail for photos she added herself).
 * Stops at the library limit; `full` tells that some photos did not fit.
 */
export async function saveInboxPhotos(
  sb: SupabaseClient,
  userId: string,
  from: string,
  photos: { name: string; load: () => Promise<Buffer> }[],
  opts: { perMail?: boolean } = {},
): Promise<{ saved: number; ids: string[]; full: boolean; limit: number }> {
  const limit = await photoLimit(sb);
  let room = Math.max(limit - (await countPhotos(sb, userId)), 0);
  const full = photos.length > room;
  if (opts.perMail) {
    // Family e-mails: also at most INBOX_PER_MAIL per e-mail and INBOX_PER_DAY a day.
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { count } = await sb.from("fk_photos").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", since);
    room = Math.min(room, INBOX_PER_MAIL, Math.max(INBOX_PER_DAY - (count ?? 0), 0));
  }
  const ids: string[] = [];
  for (const p of photos.slice(0, room)) {
    try {
      // Re-encode: smaller file, and EXIF (e.g. GPS position) is dropped.
      const jpg = await sharp(await p.load()).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
      const id = randomUUID();
      const up = await sb.storage.from(BUCKET).upload(`${userId}/${inboxFile(id)}`, jpg, { contentType: "image/jpeg" });
      if (up.error) throw new Error(up.error.message);
      const ins = await sb.from("fk_photos").insert({ id, user_id: userId, from_email: from.slice(0, 200), filename: p.name.slice(0, 200) });
      if (ins.error) {
        await sb.storage.from(BUCKET).remove([`${userId}/${inboxFile(id)}`]);
        throw new Error(ins.error.message);
      }
      ids.push(id);
    } catch (e) {
      console.error("library photo", e instanceof Error ? e.message : e);
    }
  }
  return { saved: ids.length, ids, full, limit };
}

export async function listInbox(sb: SupabaseClient, userId: string, limit = DEFAULT_PHOTO_LIMIT): Promise<InboxPhoto[]> {
  const { data } = await sb
    .from("fk_photos")
    .select("id, from_email, filename, used_project_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(Math.max(limit, DEFAULT_PHOTO_LIMIT));
  return (data ?? []) as InboxPhoto[];
}

/** Remembers a loader's result, so a photo is downloaded/read only once. */
export function once(load: () => Promise<Buffer>): () => Promise<Buffer> {
  let p: Promise<Buffer> | null = null;
  return () => (p ??= load());
}

/** Room left in the mom's library, or the limit message when `adding` photos would not fit. */
export async function libraryProblem(sb: SupabaseClient, userId: string, adding: number): Promise<string | null> {
  const limit = await photoLimit(sb);
  return (await countPhotos(sb, userId)) + adding > limit ? limitMessage(limit) : null;
}

/** Keeps photos the mom turned into a coloring page in her library, linked to that project. */
export async function keepPhotos(sb: SupabaseClient, userId: string, from: string, photos: { name: string; load: () => Promise<Buffer> }[], projectId: string) {
  const saved = await saveInboxPhotos(sb, userId, from, photos);
  if (saved.ids.length) await sb.from("fk_photos").update({ used_project_id: projectId }).eq("user_id", userId).in("id", saved.ids);
  return saved;
}
