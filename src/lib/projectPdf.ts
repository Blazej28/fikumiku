import "server-only";
import { buildPdf } from "./pdf";
import type { Store } from "./store/types";

/** Builds the print-ready PDF of a project's finished pages, or explains why it can't. */
export async function projectPdf(store: Store, id: string): Promise<{ pdf: Uint8Array; title: string; fileName: string } | { error: string; status: number }> {
  const project = await store.getProject(id);
  if (!project) return { error: "Nie ma takiego projektu.", status: 404 };
  const pages = (await store.listPages(id)).filter((p) => p.status === "done" && p.image_path);
  if (!pages.length) return { error: "Nie ma jeszcze gotowych stron.", status: 400 };
  const images = (await Promise.all(pages.map((p) => store.getImage(p.image_path!)))).filter((b): b is Buffer => Boolean(b));
  const pdf = await buildPdf(project, images);
  const fileName = (project.title.replace(/[^\p{L}\p{N} _-]/gu, "").trim().replace(/\s+/g, "-") || "kolorowanka") + ".pdf";
  return { pdf, title: project.title, fileName };
}
