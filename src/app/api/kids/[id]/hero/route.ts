import sharp from "sharp";
import { withUser, json, fail } from "@/lib/api";
import { describeHeroPhoto, heroFromPolish } from "@/lib/ai";
import { setUsageMeta } from "@/lib/usage";
import { requireFunds } from "@/lib/billing";

export const maxDuration = 60;

const MAX_BYTES = 15 * 1024 * 1024;
const missingColumns = (e: unknown) => e instanceof Error && /hero/.test(e.message) ? "Bohater nie jest jeszcze włączony w bazie (uruchom supabase/hero.sql)." : null;

// "Bohater dziecka". Either a photo (multipart: photo + consent=1) or a description
// typed by the mom (JSON: { hero_pl }). The photo is only read here, shrunk, described
// by AI once and thrown away: it is never stored.
export const POST = withUser<{ id: string }>(async (req, { store }, { id }) => {
  const kid = await store.getKid(id);
  if (!kid) return fail("Nie ma takiego dziecka.", 404);
  await requireFunds(0, () => store.isAdmin());
  setUsageMeta({ kid_id: kid.id, kid_name: kid.name });

  let hero;
  if ((req.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    const form = await req.formData();
    if (form.get("consent") !== "1") return fail("Potrzebna jest Twoja zgoda na jednorazowe przetworzenie zdjęcia.");
    const file = form.get("photo");
    if (!(file instanceof File) || !file.type.startsWith("image/") || file.size === 0 || file.size > MAX_BYTES) return fail("Wybierz zdjęcie JPG lub PNG (do 15 MB).");
    const jpeg = await sharp(Buffer.from(await file.arrayBuffer()))
      .rotate()
      .resize({ width: 768, height: 768, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toBuffer()
      .catch(() => null);
    if (!jpeg) return fail("To nie wygląda na zdjęcie.");
    hero = await describeHeroPhoto(jpeg).catch((e) => {
      console.error("describeHeroPhoto", e);
      return null;
    });
    if (hero === null) return fail("Nie udało się opisać zdjęcia. Opisz wygląd dziecka własnymi słowami poniżej.");
    if (!hero.hero_en.trim()) return fail("Nie widzę dziecka na tym zdjęciu. Spróbuj innego, na którym dobrze widać buzię i włosy.");
  } else {
    const b = await req.json();
    const pl = String(b.hero_pl ?? "").trim();
    if (pl.length < 3) return fail("Opisz wygląd dziecka, np. „krótkie kręcone włosy, okulary, lubi czapkę z daszkiem”.");
    hero = await heroFromPolish(pl);
  }

  const patch = { hero: hero.hero_en.trim().slice(0, 300), hero_pl: hero.hero_pl.trim().slice(0, 300) };
  try {
    await store.updateKid(kid.id, patch);
  } catch (e) {
    return fail(missingColumns(e) ?? "Nie udało się zapisać.", 500);
  }
  return json(patch);
});

export const DELETE = withUser<{ id: string }>(async (_req, { store }, { id }) => {
  const kid = await store.getKid(id);
  if (!kid) return fail("Nie ma takiego dziecka.", 404);
  await store.updateKid(kid.id, { hero: null, hero_pl: null });
  return json({ ok: true });
});
