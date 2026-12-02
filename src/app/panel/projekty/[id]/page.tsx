import { notFound } from "next/navigation";
import { getStore, requireUser } from "@/lib/auth";
import ProjectView from "./ProjectView";
import BookView from "./BookView";
import { bookPagePrice } from "@/lib/book/price";

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ start?: string }> }) {
  const { id } = await params;
  const store = await getStore(await requireUser());
  const project = await store.getProject(id);
  if (!project) notFound();
  const [pages, kids] = await Promise.all([store.listPages(id), store.listKids()]);
  if (project.source === "book" && project.options.book) return <BookView project={project} initialPages={pages} kid={kids.find((k) => k.id === project.kid_id)} pagePrice={await bookPagePrice(store)} />;
  return <ProjectView project={project} initialPages={pages} kid={kids.find((k) => k.id === project.kid_id)} autostart={(await searchParams).start === "1"} />;
}
