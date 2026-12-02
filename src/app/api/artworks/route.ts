import { randomUUID } from "crypto";
import sharp from "sharp";
import { withUser, json, fail } from "@/lib/api";
import { thumbnail } from "@/lib/images/process";
import { linePathOf } from "@/lib/coloring/paths";

const MAX_BYTES = 4 * 1024 * 1024; // Vercel limit for a request body is 4.5 MB

// Saves a page coloured on screen. New picture → new gallery item;
// with artwork_id the same item is overwritten (the child keeps colouring later).
export const POST = withUser(async (req, { store }) => {
  const form = await req.formData();
  const file = form.get("image");
  const kidId = String(form.get("kid_id") ?? "");
  const artworkId = String(form.get("artwork_id") ?? "");
  const pageId = String(form.get("page_id") ?? "") || null;
  const title = String(form.get("title") ?? "").trim().slice(0, 120);
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_BYTES) return fail("Obrazek jest za duży albo pusty.");

  const kid = await store.getKid(kidId);
  if (!kid) return fail("Nie ma takiego dziecka.", 404);

  // Re-encode on the server: only a real image gets stored, never bigger than 1600 px.
  const png = await sharp(Buffer.from(await file.arrayBuffer()))
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .png({ compressionLevel: 9 })
    .toBuffer()
    .catch(() => null);
  if (!png) return fail("To nie wygląda na obrazek.");

  if (artworkId) {
    const art = await store.getArtwork(artworkId);
    if (!art || art.kid_id !== kid.id) return fail("Nie ma takiej pracy.", 404);
    await store.putImage(art.image_path, png);
    await store.touchArtwork(art.id);
    return json({ ...art, updated_at: new Date().toISOString() });
  }
  // A new colouring keeps its own copy of the line art, so it can be continued
  // even after the mom redraws or deletes the original page.
  const page = pageId ? await store.getPage(pageId) : null;
  const original = page?.image_path ? await store.getImage(page.image_path) : null;
  if (!page || !original) return fail("Nie ma takiej kolorowanki.", 404);
  const imagePath = `prace/${kid.id}/${randomUUID()}.png`;
  await store.putImage(linePathOf(imagePath), await thumbnail(original, 1200));
  await store.putImage(imagePath, png);
  const art = await store.createArtwork({ kid_id: kid.id, page_id: pageId, title, image_path: imagePath });
  return json(art);
});
