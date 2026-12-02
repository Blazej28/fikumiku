import { withUser, json, fail } from "@/lib/api";
import { linePathOf } from "@/lib/coloring/paths";

export const DELETE = withUser<{ id: string }>(async (_req, { store }, { id }) => {
  const art = await store.getArtwork(id);
  if (!art) return fail("Nie ma takiej pracy.", 404);
  await store.deleteArtwork(id);
  await store.deleteImages([art.image_path, linePathOf(art.image_path)]).catch(() => undefined);
  return json({ ok: true });
});
