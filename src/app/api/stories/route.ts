import { randomUUID } from "crypto";
import sharp from "sharp";
import { withUser, json, fail } from "@/lib/api";
import { photoPrompt } from "@/lib/generate";
import { countPhotos, inboxFile, limitMessage, photoLimit, saveInboxPhotos } from "@/lib/photoInbox";
import { adminReady, supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseEnabled } from "@/lib/config";
import { supabaseServer } from "@/lib/supabase/server";
import { requireFunds } from "@/lib/billing";
import { heroInstruction, writeStory } from "@/lib/ai";
import { defaultStyleFor, STYLES } from "@/lib/styles";
import { setUsageMeta } from "@/lib/usage";
import { AGE_GROUPS, FORMATS, type AgeGroup, type PageFormat } from "@/lib/types";

export const maxDuration = 120;

const MAX_STORY_PHOTOS = 6;
const MAX_PHOTO_BYTES = 20 * 1024 * 1024;

// Fiku writes a short tale and every page becomes a colouring page with the text under it.
// Body (JSON, or multipart when there are photos): theme, pages (3–10), kid_id?, star_kid?, age_group?,
// format?, source? ("kid" from kid mode), photos[] (files) and inbox_ids[] (photos e-mailed by family).
// Photo pages are drawn from the photos. Uploaded photos are also kept in the mom's photo
// library (panel „Zdjęcia”, up to the superadmin's limit) so she can use them again.
// The pictures are drawn afterwards, page by page, through /api/pages/<id>/generate.
export const POST = withUser(async (req, { user, store }) => {
  const multipart = (req.headers.get("content-type") ?? "").includes("multipart/form-data");
  const form = multipart ? await req.formData() : null;
  const b: Record<string, unknown> = form ? Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) : await req.json();
  if (form) b.star_kid = b.star_kid === "1";
  const theme = String(b.theme ?? "").trim().slice(0, 300);
  if (!theme) return fail("Napisz, o czym ma być bajka.");
  const kid = b.kid_id ? await store.getKid(String(b.kid_id)) : null;
  const fromKid = b.source === "kid" && kid;
  let count = fromKid ? 4 : Math.max(3, Math.min(10, Number(b.pages) || 6));
  const age = (kid?.age_group ?? (AGE_GROUPS.some((a) => a.id === b.age_group) ? b.age_group : "przedszkolak")) as AgeGroup;
  const format = (FORMATS.some((f) => f.id === b.format) ? b.format : "a4") as PageFormat;
  const styleId = STYLES.some((s) => s.id === b.style_id) ? String(b.style_id) : defaultStyleFor(age).id;

  // Photos: uploaded files first, then the chosen family photos. Upright, max 1536 px, no EXIF.
  const photos: { jpg: Buffer; inboxId?: string; name?: string }[] = [];
  if (form && !fromKid) {
    for (const f of form.getAll("photos")) {
      if (photos.length >= MAX_STORY_PHOTOS) break;
      if (!(f instanceof File) || f.size === 0) continue;
      if (f.size > MAX_PHOTO_BYTES) return fail(`Zdjęcie „${f.name}” jest za duże (do 20 MB).`);
      const jpg = await sharp(Buffer.from(await f.arrayBuffer())).rotate().resize(1536, 1536, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer().catch(() => null);
      if (!jpg) return fail(`Nie umiem otworzyć zdjęcia „${f.name}”. To może być format HEIC z iPhone'a: zapisz je jako JPG (albo zrób zrzut ekranu) i dodaj jeszcze raz.`);
      photos.push({ jpg, name: f.name });
    }
    for (const id of form.getAll("inbox_ids").map(String)) {
      if (photos.length >= MAX_STORY_PHOTOS) break;
      if (!/^[0-9a-f-]{36}$/.test(id)) continue;
      const jpg = await store.getImage(inboxFile(id));
      if (jpg) photos.push({ jpg, inboxId: id });
    }
    count = Math.max(count, photos.length);
    // New photos go to the library, so check its limit before anything is charged.
    const fresh = photos.filter((p) => !p.inboxId).length;
    if (fresh && supabaseEnabled()) {
      const sb = adminReady() ? supabaseAdmin() : await supabaseServer();
      const limit = await photoLimit(sb);
      if ((await countPhotos(sb, user.id)) + fresh > limit) return fail(limitMessage(limit), 409);
    }
    console.info("story photos", { files: form.getAll("photos").length, inbox: form.getAll("inbox_ids").length, used: photos.length });
  }

  if (fromKid) {
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    const used = await store.countKidPagesSince(kid.id, since);
    if (used + count > kid.daily_limit) {
      return fail(`Na dziś zostało ${Math.max(0, kid.daily_limit - used)} kolorowanek, a bajka ma ${count} strony. Wróćmy do niej jutro!`, 429);
    }
  }

  await requireFunds(count, () => store.isAdmin());
  setUsageMeta({ kid_id: kid?.id ?? null, kid_name: kid?.name ?? null });
  const starKid = Boolean(b.star_kid ?? fromKid);
  const small = await Promise.all(photos.map((p) => sharp(p.jpg).resize(768, 768, { fit: "inside" }).jpeg({ quality: 75 }).toBuffer()));
  const story = await writeStory({ theme, count, age, kidName: kid?.name, starKid, photos: small });
  // When the child is the hero and the mom set up their character, every picture shows that child.
  const heroLine = starKid && kid?.hero ? heroInstruction(kid.hero) : `The same main character on every page: ${story.hero_en.slice(0, 300)}`;
  const { project, pages } = await store.createProject(
    {
      title: story.title.slice(0, 120) || theme.slice(0, 60),
      theme,
      style_id: styleId,
      age_group: age,
      format,
      kid_id: kid?.id ?? null,
      source: fromKid ? "kid" : "panel",
      options: {
        titlePage: !fromKid,
        blankBacks: false,
        border: 0,
        instructions: heroLine,
        story: true,
      },
    },
    story.pages.map((p, i) => ({ position: i, scene: p.text.slice(0, 600), prompt_en: p.scene_en.slice(0, 400) })),
  );
  // Each photo waits next to its page until the page is drawn.
  const sorted = [...pages].sort((a, b) => a.position - b.position);
  for (const [i, ph] of photos.entries()) {
    const page = sorted[i];
    const path = `bajka-zdjecia/${project.id}/${page.id}-${randomUUID().slice(0, 8)}.jpg`;
    await store.putImage(path, ph.jpg, "image/jpeg");
    page.prompt_en = photoPrompt(path, page.prompt_en ?? "");
    await store.updatePage(page.id, { prompt_en: page.prompt_en });
  }
  const used = photos.flatMap((p) => (p.inboxId ? [p.inboxId] : []));
  if (supabaseEnabled()) {
    const sb = adminReady() ? supabaseAdmin() : await supabaseServer();
    const fresh = photos.filter((p) => !p.inboxId);
    if (fresh.length) {
      const saved = await saveInboxPhotos(sb, user.id, user.email ?? "", fresh.map((p, i) => ({ name: p.name || `zdjęcie ${i + 1}`, load: async () => p.jpg })));
      used.push(...saved.ids);
      console.info("story photos saved to library", { saved: saved.saved, of: fresh.length });
    }
    if (used.length) await sb.from("fk_photos").update({ used_project_id: project.id }).eq("user_id", user.id).in("id", used);
  }
  return json({ project, pages: sorted }, 201);
});
