import { randomUUID } from "crypto";
import { withUser, json, fail } from "@/lib/api";
import { addNameBanner, cleanName } from "@/lib/images/nameBanner";

export const maxDuration = 60;

// Kid mode "✨ Moje imię": puts the child's name on an already drawn page (no AI, no cost).
// The project remembers it, so "Inna wersja" keeps the name too.
export const POST = withUser<{ id: string }>(async (_req, { store }, { id }) => {
  const page = await store.getPage(id);
  if (!page?.image_path) return fail("Nie ma takiej kolorowanki.", 404);
  const project = await store.getProject(page.project_id);
  if (!project) return fail("Nie ma takiej kolorowanki.", 404);
  if (project.options.nameOnPage) return json(page);
  const kid = project.kid_id ? await store.getKid(project.kid_id) : null;
  const name = cleanName(kid?.name ?? "");
  if (!name) return fail("Ta kolorowanka nie ma przypisanego dziecka.");
  const original = await store.getImage(page.image_path);
  if (!original) return fail("Nie znaleziono obrazka.", 404);

  const png = await addNameBanner(original, name, project.format);
  const imagePath = `${project.id}/${page.id}-${randomUUID().slice(0, 8)}.png`;
  await store.putImage(imagePath, png);
  await store.updateProject(project.id, { options: { ...project.options, nameOnPage: name } });
  await store.updatePage(page.id, { image_path: imagePath });
  await store.deleteImages([page.image_path]).catch(() => undefined);
  return json({ ...page, image_path: imagePath });
});
