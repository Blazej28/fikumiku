import { notFound } from "next/navigation";
import { getStore, requireUser } from "@/lib/auth";
import { linePathOf } from "@/lib/coloring/paths";
import ColoringBoard from "./ColoringBoard";

// /dziecko/<kid>/koloruj?strona=<page id>  → colour a fresh copy of a page
// /dziecko/<kid>/koloruj?praca=<artwork id> → keep colouring a saved picture
export default async function ColorPage({ params, searchParams }: { params: Promise<{ kidId: string }>; searchParams: Promise<{ strona?: string; praca?: string }> }) {
  const { kidId } = await params;
  const { strona, praca } = await searchParams;
  const store = await getStore(await requireUser());
  const kid = await store.getKid(kidId);
  if (!kid) notFound();

  if (praca) {
    const art = await store.getArtwork(praca);
    if (!art || art.kid_id !== kid.id) notFound();
    const v = encodeURIComponent(art.updated_at);
    return (
      <ColoringBoard
        kid={kid}
        lineSrc={`/api/files/${linePathOf(art.image_path)}`}
        artSrc={`/api/files/${art.image_path}?v=${v}`}
        pageId={art.page_id}
        artworkId={art.id}
        title={art.title}
      />
    );
  }

  const page = strona ? await store.getPage(strona) : null;
  if (!page?.image_path) notFound();
  const project = await store.getProject(page.project_id);
  return (
    <ColoringBoard
      kid={kid}
      lineSrc={`/api/files/${page.image_path}?w=1200`}
      artSrc={null}
      pageId={page.id}
      artworkId={null}
      title={project?.title ?? page.scene}
    />
  );
}
