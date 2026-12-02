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
    const scene = String(b.scene ?? "").trim();
    const start = pages.length ? Math.max(...pages.map((p) => p.position)) + 1 : 0;
    const planned = scene ? [] : await planScenes(project.theme, count, project.age_group, project.options.instructions);
    const created = await store.addPages(
      id,
      Array.from({ length: count }, (_, i) =>
        scene
          ? { position: start + i, scene, prompt_en: null }
          : { position: start + i, scene: planned[i]?.pl ?? project.theme, prompt_en: planned[i]?.en ?? project.theme },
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
