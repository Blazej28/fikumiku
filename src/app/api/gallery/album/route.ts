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
  if (!data?.length) return fail(`W ${year} roku nie ma jeszcze zdjęć w galerii.`, 404);

  const kids = await store.listKids();
  const kidName = (id: string | null) => kids.find((k) => k.id === id)?.name;
  const photos: AlbumPhoto[] = [];
  for (const r of data) {
    const jpg = await store.getImage(r.image_path);
    if (jpg) photos.push({ jpg, caption: r.caption, takenOn: r.taken_on, kidName: kidId ? undefined : kidName(r.kid_id) });
  }
  const who = kidId ? kidName(kidId) : null;
  const title = who ? `${who}: album ${year}` : `Nasze kolorowanki ${year}`;
  const pdf = await buildAlbum(title, who ? "Prace pokolorowane przez cały rok" : `Rodzina ${user.name}`, photos);
  const file = title.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/[^a-z0-9]+/g, "-");
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${file}.pdf"` },
  });
});
