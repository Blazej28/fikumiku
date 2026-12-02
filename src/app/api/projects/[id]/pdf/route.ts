import { withUser, fail } from "@/lib/api";
import { buildPdf } from "@/lib/pdf";

export const maxDuration = 60;

export const GET = withUser<{ id: string }>(async (_req, { store }, { id }) => {
  const project = await store.getProject(id);
  if (!project) return fail("Nie ma takiego projektu.", 404);
  const pages = (await store.listPages(id)).filter((p) => p.status === "done" && p.image_path);
  if (!pages.length) return fail("Nie ma jeszcze gotowych stron.");
  const images = (await Promise.all(pages.map((p) => store.getImage(p.image_path!)))).filter((b): b is Buffer => Boolean(b));
  const pdf = await buildPdf(project, images);
  const name = project.title.replace(/[^\p{L}\p{N} _-]/gu, "").trim().replace(/\s+/g, "-") || "kolorowanka";
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="fikumiku.pdf"; filename*=UTF-8''${encodeURIComponent(name)}.pdf`,
    },
  });
});
