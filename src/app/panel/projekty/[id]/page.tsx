import { notFound } from "next/navigation";
import { getStore, requireUser } from "@/lib/auth";
import { getPrintSettings, printPrice } from "@/lib/print";
import ProjectView from "./ProjectView";

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ start?: string }> }) {
  const { id } = await params;
  const store = await getStore(await requireUser());
  const project = await store.getProject(id);
  if (!project) notFound();
  const [pages, kids, print] = await Promise.all([store.listPages(id), store.listKids(), getPrintSettings()]);
  const { price } = printPrice(print);
  return (
    <div className="grid gap-6">
      <ProjectView project={project} initialPages={pages} kid={kids.find((k) => k.id === project.kid_id)} autostart={(await searchParams).start === "1"} />
      <div className="card flex flex-wrap items-center gap-4 border-dashed p-5">
        <span className="text-4xl">📦</span>
        <div className="grid flex-1 gap-1">
          <p className="text-lg font-black">
            Wydrukowana książeczka prosto do domu{" "}
            {!print.enabled && <span className="ml-1 rounded-full bg-sun/40 px-3 py-0.5 align-middle text-xs font-bold">wkrótce</span>}
          </p>
          <p className="text-sm text-muted">
            Wydrukujemy tę kolorowankę jako książeczkę w miękkiej oprawie i wyślemy pod Twój adres. Drukarnia partnerska w Polsce, dostawa zwykle 3–5 dni.
            Cena około <b className="text-ink">{price} zł</b> z dostawą.
          </p>
        </div>
        <button className="btn-soft" disabled title={print.enabled ? "" : "Już niedługo"}>{print.enabled ? "Zamów druk" : "Już niedługo"}</button>
      </div>
    </div>
  );
}
