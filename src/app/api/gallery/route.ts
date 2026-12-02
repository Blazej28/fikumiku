import { randomUUID } from "crypto";
import sharp from "sharp";
import { withUser, json, fail } from "@/lib/api";
import { supabaseEnabled } from "@/lib/config";
import { supabaseServer } from "@/lib/supabase/server";

export const maxDuration = 60;

const MAX_FILES = 10;
const MAX_BYTES = 15 * 1024 * 1024;

export const GET = withUser(async () => {
  if (!supabaseEnabled()) return json([]);
  const sb = await supabaseServer();
  const { data, error } = await sb.from("fk_gallery").select("*").order("taken_on", { ascending: false }).order("created_at", { ascending: false }).limit(2000);
  if (error) throw new Error(error.code === "42P01" ? "Galeria nie jest jeszcze włączona w bazie." : error.message);
  return json(data);
});

// Upload photos of colored pages: photos[], kid_id?, caption?, taken_on? (YYYY-MM-DD).
export const POST = withUser(async (req, { user, store }) => {
  if (!supabaseEnabled()) return fail("Galeria działa tylko na fikumiku.studio.");
  const form = await req.formData();
  const files = form.getAll("photos").filter((f): f is File => f instanceof File && f.type.startsWith("image/") && f.size > 0 && f.size <= MAX_BYTES);
  if (!files.length) return fail("Wybierz zdjęcie JPG lub PNG (do 15 MB).");
  const caption = String(form.get("caption") ?? "").trim().slice(0, 80);
  const taken = String(form.get("taken_on") ?? "");
  const takenOn = /^\d{4}-\d{2}-\d{2}$/.test(taken) ? taken : new Date().toISOString().slice(0, 10);
  let kidId: string | null = null;
  const k = String(form.get("kid_id") ?? "");
  if (k) kidId = (await store.getKid(k))?.id ?? null;

  const sb = await supabaseServer();
  const rows = [];
  for (const f of files.slice(0, MAX_FILES)) {
    // Upright (EXIF), max 2000 px, JPEG: good for the album and small enough to store.
    const jpg = await sharp(Buffer.from(await f.arrayBuffer())).rotate().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
    const path = `galeria/${randomUUID()}.jpg`;
    await store.putImage(path, jpg, "image/jpeg");
    const { data, error } = await sb.from("fk_gallery").insert({ user_id: user.id, kid_id: kidId, image_path: path, caption, taken_on: takenOn }).select().single();
    if (error) {
      await store.deleteImages([path]).catch(() => undefined);
      throw new Error(error.code === "42P01" ? "Galeria nie jest jeszcze włączona w bazie." : error.message);
    }
    rows.push(data);
  }
  return json(rows, 201);
});
