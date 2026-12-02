import sharp from "sharp";
import { withUser, fail } from "@/lib/api";
import { supabaseServer } from "@/lib/supabase/server";
import { buildAlbum, type AlbumPhoto } from "@/lib/album";

export const maxDuration = 300;
const MAX_PAGES = 150;

// GET ?year=2026&kid=<id>: the album PDF for one year (optionally one child).
export const GET = withUser(async (req, { user, store }) => {
  const url = new URL(req.url);
  const year = Number(url.searchParams.get("year")) || new Date().getFullYear();
  const kidId = url.searchParams.get("kid");
  const sb = await supabaseServer();
  let q = sb.from("fk_gallery").select("*").gte("taken_on", `${year}-01-01`).lte("taken_on", `${year}-12-31`).order("taken_on").order("created_at").limit(MAX_PAGES);
  if (kidId) q = q.eq("kid_id", kidId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  // Plus the pictures coloured on screen in kid mode.
  const arts = (await store.listArtworks({ kidId: kidId ?? undefined, limit: 1000 }).catch(() => []))
    .filter((a) => a.updated_at.startsWith(String(year)));
  const rows = [
    ...(data ?? []).map((r) => ({ path: r.image_path as string, caption: r.caption as string, takenOn: r.taken_on as string, kid: r.kid_id as string | null, png: false })),
    ...arts.map((a) => ({ path: a.image_path, caption: a.title, takenOn: a.updated_at.slice(0, 10), kid: a.kid_id as string | null, png: true })),
  ]
    .sort((a, b) => a.takenOn.localeCompare(b.takenOn))
    .slice(0, MAX_PAGES);
  if (!rows.length) return fail(`W ${year} roku nie ma jeszcze prac w galerii.`, 404);

  const kids = await store.listKids();
  const kidName = (id: string | null) => kids.find((k) => k.id === id)?.name;
  const photos: AlbumPhoto[] = [];
  for (const r of rows) {
    const raw = await store.getImage(r.path);
    if (!raw) continue;
    const jpg = r.png ? await sharp(raw).flatten({ background: "#ffffff" }).jpeg({ quality: 90 }).toBuffer() : raw;
    photos.push({ jpg, caption: r.caption, takenOn: r.takenOn, kidName: kidId ? undefined : kidName(r.kid) });
  }
  const who = kidId ? kidName(kidId) : null;
  const title = who ? `${who}: album ${year}` : `Nasze kolorowanki ${year}`;
  const pdf = await buildAlbum(title, who ? "Prace pokolorowane przez cały rok" : `Rodzina ${user.name}`, photos);
  const file = title.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/[^a-z0-9]+/g, "-");
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${file}.pdf"` },
  });
});
