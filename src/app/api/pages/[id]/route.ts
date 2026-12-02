import { randomUUID } from "crypto";
import { withUser, json, fail } from "@/lib/api";
import { refitLineArt } from "@/lib/images/process";

// Change what a page shows (then the client regenerates it).
export const PATCH = withUser<{ id: string }>(async (req, { store }, { id }) => {
  const page = await store.getPage(id);
  if (!page) return fail("Nie ma takiej strony.", 404);
  const body = await req.json();
  // Turn this one page: the drawing is re-fitted to the other shape, nothing is redrawn.
  if (body.orientation === "pionowo" || body.orientation === "poziomo") {
    const project = await store.getProject(page.project_id);
    if (!project || !["a4", "a4-poziomo"].includes(project.format)) return fail("Obracanie działa dla stron A4.");
    if (!page.image_path) return fail("Ta strona nie ma jeszcze rysunku.");
    const data = await store.getImage(page.image_path);
    if (!data) return fail("Nie znaleziono rysunku.", 404);
    const next = `${project.id}/${page.id}-${randomUUID().slice(0, 8)}.png`;
    await store.putImage(next, await refitLineArt(data, body.orientation === "poziomo" ? "a4-poziomo" : "a4"));
    await store.deleteImages([page.image_path]).catch(() => undefined);
    await store.updatePage(id, { image_path: next });
    return json({ ok: true, image_path: next });
  }
  const { scene } = body;
  const text = String(scene ?? "").trim().slice(0, 600);
  if (!text) return fail("Opisz, co ma być na stronie.");
  // A story page drawn from a photo keeps its photo when only the text changes.
  await store.updatePage(id, { scene: text, prompt_en: page.prompt_en?.startsWith("photo:") ? page.prompt_en : null });
  return json({ ok: true });
});

export const DELETE = withUser<{ id: string }>(async (_req, { store }, { id }) => {
  const page = await store.getPage(id);
  if (!page) return fail("Nie ma takiej strony.", 404);
  if (page.image_path) await store.deleteImages([page.image_path]);
  await store.deletePage(id);
  return json({ ok: true });
});
