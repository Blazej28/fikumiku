import { withUser, fail } from "@/lib/api";
import { renderProject } from "@/lib/book/server";
import { toSvg } from "@/lib/book/render";

// Preview of one page of an activity book (same drawing as the PDF).
export const GET = withUser<{ id: string }>(async (req, { store }, { id }) => {
  const project = await store.getProject(id);
  if (!project || project.source !== "book") return fail("Nie ma takiej książeczki.", 404);
  const url = new URL(req.url);
  const n = Math.max(0, Number(url.searchParams.get("page")) || 0);
  const pages = await renderProject(project, await store.listPages(id));
  const page = pages[Math.min(n, pages.length - 1)];
  return new Response(toSvg(page, (p) => `/api/files/${p}?w=900`), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": url.searchParams.has("v") ? "private, max-age=3600" : "private, no-store",
    },
  });
});
