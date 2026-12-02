import "server-only";
import { randomUUID } from "crypto";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { photoToLineArt } from "./images/providers";
import { toPrintableLineArt } from "./images/process";
import { setUsageMeta } from "./usage";
import { AGE_GROUPS, type AgeGroup, type Kid } from "./types";
import type { Store } from "./store/types";

// Turns parents' photos (from e-mail or the panel upload) into a coloring book.
// Photos the mom sends herself are only held in memory; family photos wait in the inbox (photoInbox.ts).

export const MAX_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 20 * 1024 * 1024;
export const PHOTOS_PER_DAY = Number(process.env.MAIL_PHOTOS_PER_DAY ?? 10);

export interface PhotoInput {
  name: string;
  load: () => Promise<Buffer>;
}

/** How many more photo pages this parent may make today. */
export async function photosLeftToday(sb: SupabaseClient, userId: string): Promise<number> {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await sb
    .from("fk_pages")
    .select("id, fk_projects!inner(source)", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("fk_projects.source", "mail")
    .gte("created_at", since);
  return Math.max(PHOTOS_PER_DAY - (count ?? 0), 0);
}

/** Must run inside withUsage so every image's cost lands in the counter. */
export async function makePhotoBook(sb: SupabaseClient, store: Store, userId: string, photos: PhotoInput[], title: string) {
  const kid = ((await sb.from("fk_kids").select("*").eq("user_id", userId).order("created_at").limit(1)).data?.[0] ?? null) as Kid | null;
  const age: AgeGroup = kid?.age_group ?? "przedszkolak";
  const ageHint = AGE_GROUPS.find((a) => a.id === age)?.hint ?? "";

  const { project, pages } = await store.createProject(
    {
      kid_id: kid?.id ?? null,
      title: title.slice(0, 80) || "Kolorowanka ze zdjęcia",
      theme: "zdjęcie",
      style_id: "grube-kontury",
      age_group: age,
      format: "a4",
      options: { titlePage: false, blankBacks: false, border: 0, instructions: "" },
      source: "mail",
    },
    photos.map((p, i) => ({
      position: i,
      // The parent's own name for it ("Dom pod lasem") beats the file name.
      scene: title.trim() ? (photos.length > 1 ? `${title.trim()} (${i + 1})` : title.trim()).slice(0, 200) : `Ze zdjęcia: ${p.name}`,
      prompt_en: "photo",
    })),
  );

  const failed: string[] = [];
  for (const [i, photo] of photos.entries()) {
    const page = pages.find((p) => p.position === i)!;
    setUsageMeta({ project_id: project.id, page_id: page.id, kid_id: kid?.id ?? null, kid_name: kid?.name ?? null });
    await store.updatePage(page.id, { status: "generating" });
    try {
      const img = sharp(await photo.load()).rotate();
      const { width = 1, height = 1 } = await img.metadata();
      const png = await img.resize(1536, 1536, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
      const art = await photoToLineArt(png, { portrait: height >= width, ageHint, seed: page.id });
      const imagePath = `${project.id}/${page.id}-${randomUUID().slice(0, 8)}.png`;
      await store.putImage(imagePath, await toPrintableLineArt(art, "a4"));
      await store.updatePage(page.id, { status: "done", image_path: imagePath });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.error("photo page", message);
      failed.push(photo.name);
      await store.updatePage(page.id, {
        status: "error",
        error: /unsupported image format|heif|heic/i.test(message) ? "Nie umiem otworzyć tego formatu. Wyślij zdjęcie JPG lub PNG." : message.slice(0, 500),
      });
    }
  }
  return { projectId: project.id, done: photos.length - failed.length, failed };
}
