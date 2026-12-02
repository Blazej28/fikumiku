import "server-only";
import { buildPdf } from "./pdf";
import type { Store } from "./store/types";

/** Builds the print-ready PDF of a project's finished pages, or explains why it can't. */
export async function projectPdf(store: Store, id: string): Promise<{ pdf: Uint8Array; title: string; fileName: string } | { error: string; status: number }> {
  const project = await store.getProject(id);
  if (!project) return { error: "Nie ma takiego projektu.", status: 404 };
  const pages = (await store.listPages(id)).filter((p) => p.status === "done" && p.image_path);
  if (!pages.length) return { error: "Nie ma jeszcze gotowych stron.", status: 400 };
  const loaded = await Promise.all(pages.map(async (p) => ({ img: await store.getImage(p.image_path!), text: p.scene })));
  const ok = loaded.filter((x): x is { img: Buffer; text: string } => Boolean(x.img));
  const images = ok.map((x) => x.img);
  // A tale prints its text under every picture.
  const pdf = await buildPdf(project, images, { texts: project.options.story ? ok.map((x) => x.text) : undefined });
  const fileName = (project.title.replace(/[^\p{L}\p{N} _-]/gu, "").trim().replace(/\s+/g, "-") || "kolorowanka") + ".pdf";
  return { pdf, title: project.title, fileName };
}
