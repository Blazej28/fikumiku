import { withUser, json, fail } from "@/lib/api";

// Change what a page shows (then the client regenerates it).
export const PATCH = withUser<{ id: string }>(async (req, { store }, { id }) => {
  const page = await store.getPage(id);
  if (!page) return fail("Nie ma takiej strony.", 404);
  const { scene } = await req.json();
  const text = String(scene ?? "").trim().slice(0, 300);
  if (!text) return fail("Opisz, co ma być na stronie.");
  await store.updatePage(id, { scene: text, prompt_en: null });
  return json({ ok: true });
});

export const DELETE = withUser<{ id: string }>(async (_req, { store }, { id }) => {
  const page = await store.getPage(id);
  if (!page) return fail("Nie ma takiej strony.", 404);
  if (page.image_path) await store.deleteImages([page.image_path]);
  await store.deletePage(id);
  return json({ ok: true });
});
