import { withUser, json, fail } from "@/lib/api";
import { planScenes } from "@/lib/ai";
import { requireFunds } from "@/lib/billing";

export const maxDuration = 60;

export const GET = withUser<{ id: string }>(async (_req, { store }, { id }) => {
  const project = await store.getProject(id);
  if (!project) return fail("Nie ma takiego projektu.", 404);
  return json({ project, pages: await store.listPages(id) });
});

export const PATCH = withUser<{ id: string }>(async (req, { store }, { id }) => {
  const project = await store.getProject(id);
  if (!project) return fail("Nie ma takiego projektu.", 404);
  const b = await req.json();
  const patch: Record<string, unknown> = {};
  if (typeof b.title === "string" && b.title.trim()) patch.title = b.title.trim().slice(0, 120);
  if (b.options && typeof b.options === "object") {
    patch.options = {
      ...project.options,
      titlePage: b.options.titlePage ?? project.options.titlePage,
      blankBacks: b.options.blankBacks ?? project.options.blankBacks,
      border: Math.max(0, Math.min(5, Number(b.options.border ?? project.options.border) || 0)),
    };
  }
  await store.updateProject(id, patch);
  return json({ ok: true });
});

export const DELETE = withUser<{ id: string }>(async (_req, { store }, { id }) => {
  const pages = await store.listPages(id);
  await store.deleteImages(pages.map((p) => p.image_path).filter((p): p is string => Boolean(p)));
  await store.deleteProject(id);
  return json({ ok: true });
});

// Actions: { action: "add_pages", count, scene? } | { action: "duplicate" }
export const POST = withUser<{ id: string }>(async (req, { store }, { id }) => {
  const project = await store.getProject(id);
  if (!project) return fail("Nie ma takiego projektu.", 404);
  const b = await req.json();
  const pages = await store.listPages(id);

  if (b.action === "add_pages") {
    const count = Math.max(1, Math.min(20, Number(b.count) || 1));
    await requireFunds(count, () => store.isAdmin());
    const scene = String(b.scene ?? "").trim().slice(0, 500);
    // Photo books have no real theme ("zdjęcie"), so a new page needs the parent's own description.
    if (!scene && project.source === "mail") return fail("Napisz, co ma być na nowej stronie, np. „kotek na kocyku”.");
    const start = pages.length ? Math.max(...pages.map((p) => p.position)) + 1 : 0;
    // One page with a description: draw exactly that. Several: Fiku plans varied scenes around it.
    const planned = scene && count === 1 ? [] : await planScenes(scene || project.theme, count, project.age_group, project.options.instructions);
    const created = await store.addPages(
      id,
      Array.from({ length: count }, (_, i) =>
        planned.length
          ? { position: start + i, scene: planned[i]?.pl ?? planned[0].pl, prompt_en: planned[i]?.en ?? planned[0].en }
          : { position: start + i, scene, prompt_en: null },
      ),
    );
    return json(created, 201);
  }

  if (b.action === "duplicate") {
    const { project: copy } = await store.createProject(
      {
        title: `${project.title} (kopia)`,
        theme: project.theme,
        style_id: project.style_id,
        age_group: project.age_group,
        format: project.format,
        kid_id: project.kid_id,
        source: project.source,
        options: project.options,
      },
      pages.map((p) => ({ position: p.position, scene: p.scene, prompt_en: p.prompt_en })),
    );
    return json(copy, 201);
  }

  return fail("Nieznana akcja.");
});
