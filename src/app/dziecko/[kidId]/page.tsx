import { notFound } from "next/navigation";
import { getStore, requireUser } from "@/lib/auth";
import KidStudio from "./KidStudio";

export default async function KidPage({ params }: { params: Promise<{ kidId: string }> }) {
  const { kidId } = await params;
  const store = await getStore(await requireUser());
  const kid = await store.getKid(kidId);
  if (!kid) notFound();
  const projects = await store.listProjects({ kidId, limit: 24 });
  const gallery = projects
    .filter((p) => p.source === "kid" && p.cover?.image_path)
    .map((p) => ({ pageId: p.cover!.id, image: p.cover!.image_path!, title: p.title }));
  return <KidStudio kid={kid} gallery={gallery} />;
}
