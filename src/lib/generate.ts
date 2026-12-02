import "server-only";
import { randomUUID } from "crypto";
import sharp from "sharp";
import { buildImagePrompt } from "./styles";
import { generateImage } from "./images/providers";
import { toPrintableLineArt } from "./images/process";
import { addNameBanner } from "./images/nameBanner";
import { isLandscape } from "./formats";
import { sceneToEnglish } from "./ai";
import { setUsageMeta } from "./usage";
import type { Store } from "./store/types";
import type { Page } from "./types";

/** Generates (or regenerates) one page and stores the print-ready PNG. */
export async function generatePage(store: Store, page: Page): Promise<Page> {
  const project = await store.getProject(page.project_id);
  if (!project) throw new Error("Nie znaleziono projektu.");
  const kid = project.kid_id ? await store.getKid(project.kid_id) : null;
  setUsageMeta({ project_id: project.id, page_id: page.id, kid_id: project.kid_id, kid_name: kid?.name ?? null });

  await store.updatePage(page.id, { status: "generating", error: null });
  try {
    const sceneEn = page.prompt_en || (await sceneToEnglish(page.scene, project.options.allowText));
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
