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
  const demo = project.options.demo ? (
    <p className="card border-dashed px-5 py-3 text-sm font-bold">
      To przykład na start: tak może wyglądać Twój projekt. Możesz go pobrać, zmieniać albo usunąć.
    </p>
  ) : null;
  if (project.source === "book" && project.options.book) return <div className="grid gap-6">{demo}<BookView project={project} initialPages={pages} kid={kids.find((k) => k.id === project.kid_id)} pagePrice={await bookPagePrice(store)} /></div>;
  return (
    <div className="grid gap-6">
      {demo}
      <ProjectView project={project} initialPages={pages} kid={kids.find((k) => k.id === project.kid_id)} autostart={(await searchParams).start === "1"} />
      <div className="card flex items-center gap-4 border-dashed p-5">
        <span className="text-4xl">📦</span>
        <p className="font-bold">
          Wkrótce będzie można zamówić tę kolorowankę jako wydrukowaną książeczkę, z dostawą do domu.
        </p>
      </div>
    </div>
  );
}
