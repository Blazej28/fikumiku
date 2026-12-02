import { getStore, requireUser } from "@/lib/auth";
import { supabaseEnabled } from "@/lib/config";
import Gallery, { type Item } from "./Gallery";

export default async function GalleryPage() {
  const store = await getStore(await requireUser());
  const [kids, arts] = await Promise.all([store.listKids(), store.listArtworks({ limit: 1000 }).catch(() => [])]);
  // Pictures the children coloured on screen sit next to the photographed paper pages.
  const screen: Item[] = arts.map((a) => ({
    id: a.id,
    kid_id: a.kid_id,
    image_path: a.image_path,
    caption: a.title,
    taken_on: a.updated_at.slice(0, 10),
    screen: true,
    version: a.updated_at,
  }));
  return <Gallery kids={kids} enabled={supabaseEnabled()} screen={screen} />;
}
