import { withUser, json, fail } from "@/lib/api";
import { addPuzzles, regenerate } from "@/lib/book/server";
import { PUZZLE_KINDS, type PuzzleKind } from "@/lib/book/types";

// Actions on an activity book:
// { action: "regenerate", page_id } – new version of one puzzle
// { action: "add", kind, count }    – more pages of one kind
// { action: "settings", answers?, title_page?, name? }
export const POST = withUser<{ id: string }>(async (req, { store }, { id }) => {
  const project = await store.getProject(id);
  if (!project || project.source !== "book" || !project.options.book) return fail("Nie ma takiej książeczki.", 404);
  const b = await req.json();
  if (b.action === "regenerate") {
    const page = await store.getPage(String(b.page_id));
    if (!page || page.project_id !== id) return fail("Nie ma takiej strony.", 404);
    await regenerate(store, project, page);
  } else if (b.action === "add") {
    if (!PUZZLE_KINDS.some((k) => k.id === b.kind)) return fail("Wybierz rodzaj zadań.");
    await addPuzzles(store, project, b.kind as PuzzleKind, Math.max(1, Math.min(20, Number(b.count) || 1)));
  } else if (b.action === "settings") {
    const book = { ...project.options.book };
    if (typeof b.answers === "boolean") book.answers = b.answers;
    if (typeof b.name === "string") book.name = b.name.trim().slice(0, 20);
    await store.updateProject(id, {
      options: { ...project.options, titlePage: typeof b.title_page === "boolean" ? b.title_page : project.options.titlePage, book },
    });
  } else return fail("Nieznana akcja.");
  return json({ project: await store.getProject(id), pages: await store.listPages(id) });
});
