import { getStore, requireUser } from "@/lib/auth";
import { supabaseEnabled } from "@/lib/config";
import Gallery from "./Gallery";

export default async function GalleryPage() {
  const store = await getStore(await requireUser());
  return <Gallery kids={await store.listKids()} enabled={supabaseEnabled()} />;
}
