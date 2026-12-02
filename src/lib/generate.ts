import "server-only";
import { randomUUID } from "crypto";
import sharp from "sharp";
import { buildImagePrompt } from "./styles";
import { generateImage, photoToLineArt } from "./images/providers";
import { toPrintableLineArt } from "./images/process";
import { addNameBanner } from "./images/nameBanner";
import { isLandscape } from "./formats";
import { sceneToEnglish } from "./ai";
import { setUsageMeta } from "./usage";
import type { Store } from "./store/types";
import { AGE_GROUPS, type Page } from "./types";

// A story page drawn from a family photo: prompt_en is "photo:<stored photo>|<English scene>".
// The photo is deleted once the page is drawn; a redraw then uses the scene text.
export const photoPrompt = (path: string, sceneEn: string) => `photo:${path}|${sceneEn}`;
function parsePhotoPrompt(p: string | null) {
  if (!p?.startsWith("photo:")) return null;
  const [path, ...rest] = p.slice(6).split("|");
  return { path, sceneEn: rest.join("|") };
}

/** Generates (or regenerates) one page and stores the print-ready PNG. */
export async function generatePage(store: Store, page: Page): Promise<Page> {
  const project = await store.getProject(page.project_id);
  if (!project) throw new Error("Nie znaleziono projektu.");
  const kid = project.kid_id ? await store.getKid(project.kid_id) : null;
  setUsageMeta({ project_id: project.id, page_id: page.id, kid_id: project.kid_id, kid_name: kid?.name ?? null });

  await store.updatePage(page.id, { status: "generating", error: null });
  try {
    const fromPhoto = parsePhotoPrompt(page.prompt_en);
    const photo = fromPhoto ? await store.getImage(fromPhoto.path) : null;
    if (fromPhoto && photo) {
      const portrait = !isLandscape(project.format);
      const art = await photoToLineArt(await sharp(photo).png().toBuffer(), {
        portrait,
        ageHint: AGE_GROUPS.find((a) => a.id === project.age_group)?.hint ?? "",
        seed: page.id,
      });
      let png = await toPrintableLineArt(art, project.format);
      if (project.options.nameOnPage) png = await addNameBanner(png, project.options.nameOnPage, project.format);
      const imagePath = `${project.id}/${page.id}-${randomUUID().slice(0, 8)}.png`;
      await store.putImage(imagePath, png);
      if (page.image_path) await store.deleteImages([page.image_path]).catch(() => undefined);
      await store.updatePage(page.id, { status: "done", image_path: imagePath, prompt_en: fromPhoto.sceneEn || null });
      await store.deleteImages([fromPhoto.path]).catch(() => undefined);
      return (await store.getPage(page.id))!;
    }
    const sceneEn = (fromPhoto ? fromPhoto.sceneEn : page.prompt_en) || (await sceneToEnglish(page.scene, project.options.allowText));
    const prompt = buildImagePrompt({
      styleId: project.style_id,
      age: project.age_group,
      scene: sceneEn,
      instructions: project.options.instructions,
      allowText: project.options.allowText,
    });
    // A page the parent turned keeps its own orientation when redrawn.
    let format = project.format;
    if ((format === "a4" || format === "a4-poziomo") && page.image_path) {
      const old = await store.getImage(page.image_path);
      const meta = old ? await sharp(old).metadata().catch(() => null) : null;
      if (meta?.width && meta.height) format = meta.width > meta.height ? "a4-poziomo" : "a4";
    }
    const raw = await generateImage({ prompt, portrait: format !== "square", landscape: isLandscape(format), seed: page.id + Date.now() });
    let png = await toPrintableLineArt(raw, format);
    if (project.options.nameOnPage) png = await addNameBanner(png, project.options.nameOnPage, format);
    const imagePath = `${project.id}/${page.id}-${randomUUID().slice(0, 8)}.png`;
    await store.putImage(imagePath, png);
    if (page.image_path) await store.deleteImages([page.image_path]).catch(() => undefined);
    await store.updatePage(page.id, { status: "done", image_path: imagePath, prompt_en: sceneEn });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("generatePage", message);
    await store.updatePage(page.id, { status: "error", error: message.slice(0, 500) });
  }
  return (await store.getPage(page.id))!;
}
