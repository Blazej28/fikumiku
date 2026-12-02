import Link from "next/link";
import { STYLES } from "@/lib/styles";
import { AGE_GROUPS } from "@/lib/types";

export default function Styles() {
  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-3xl font-black">Biblioteka stylów</h1>
        <p className="text-muted">Każdy styl ma własny przepis dla AI. Własne style z obrazków wzorcowych dodamy w kolejnym etapie.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {STYLES.map((s) => (
          <div key={s.id} className="card flex flex-col p-5">
            <div className="text-4xl">{s.emoji}</div>
            <h2 className="mt-2 text-xl font-black">{s.name}</h2>
            <p className="mt-1 text-muted">{s.description}</p>
            <dl className="mt-3 grid gap-1 text-sm">
              <div><dt className="inline font-bold">Złożoność: </dt><dd className="inline">{s.complexity}</dd></div>
              <div><dt className="inline font-bold">Idealny dla: </dt><dd className="inline">{s.bestFor.map((a) => AGE_GROUPS.find((g) => g.id === a)?.label).join(", ")}</dd></div>
            </dl>
            <Link href={`/panel/nowa?styl=${s.id}`} className="btn-soft mt-4 self-start">Użyj stylu</Link>
          </div>
        ))}
      </div>
    </div>
  );
}
