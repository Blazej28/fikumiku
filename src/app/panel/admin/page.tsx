import Link from "next/link";
import { notFound } from "next/navigation";
import { getStore, requireUser } from "@/lib/auth";
import { config, textModel, textProvider } from "@/lib/config";
import type { Usage } from "@/lib/types";
import InviteForm from "@/components/InviteForm";

export const metadata = { title: "Superadmin – koszty" };
export const dynamic = "force-dynamic";

const PLN = Number(process.env.USD_PLN ?? 4);
const usd = (v: number) => `$${v.toFixed(v < 0.01 ? 4 : v < 1 ? 3 : 2)}`;
const pln = (v: number) => `${(v * PLN).toFixed(2).replace(".", ",")} zł`;

type Group = { cost: number; images: number; texts: number };

function sum(rows: Usage[]) {
  return rows.reduce((a, r) => a + Number(r.cost_usd), 0);
}

function groupBy(rows: Usage[], key: (r: Usage) => string): [string, Group][] {
  const m = new Map<string, Group>();
  for (const r of rows) {
    const k = key(r);
    const g = m.get(k) ?? { cost: 0, images: 0, texts: 0 };
    g.cost += Number(r.cost_usd);
    if (r.kind === "image") g.images++;
    else if (r.kind === "text") g.texts++;
    m.set(k, g);
  }
  return [...m.entries()].sort((a, b) => b[1].cost - a[1].cost);
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card p-5">
      <p className="text-sm font-bold text-muted">{label}</p>
      <p className="mt-1 text-3xl font-black">{value}</p>
      {sub && <p className="text-sm text-muted">{sub}</p>}
    </div>
  );
}

function Table({ title, rows, first }: { title: string; first: string; rows: [string, Group][] }) {
  return (
    <div className="card overflow-hidden">
      <h2 className="px-5 pt-5 text-lg font-black">{title}</h2>
      {rows.length === 0 ? (
        <p className="p-5 text-muted">Jeszcze nic.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="mt-3 w-full text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="px-5 py-2">{first}</th>
                <th className="px-3 py-2 text-right">Obrazki</th>
                <th className="px-3 py-2 text-right">Rozmowy</th>
                <th className="px-5 py-2 text-right">Koszt</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([k, g]) => (
                <tr key={k} className="border-t border-line">
                  <td className="px-5 py-2 font-bold">{k}</td>
                  <td className="px-3 py-2 text-right">{g.images}</td>
                  <td className="px-3 py-2 text-right">{g.texts}</td>
                  <td className="whitespace-nowrap px-5 py-2 text-right">
                    {usd(g.cost)} <span className="text-muted">· {pln(g.cost)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default async function Admin({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const user = await requireUser();
  const store = await getStore(user);
  if (!(await store.isAdmin())) notFound();

  const { m } = await searchParams;
  const now = new Date();
  const [y, mo] = m && /^\d{4}-\d{2}$/.test(m) ? m.split("-").map(Number) : [now.getFullYear(), now.getMonth() + 1];
  const start = new Date(y, mo - 1, 1);
  const end = new Date(y, mo, 1);
  const prev = new Date(y, mo - 2, 1);
  const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const isCurrent = ym(start) === ym(now);

  const rows = (await store.listUsage(start)).filter((r) => new Date(r.created_at) < end);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayRows = rows.filter((r) => new Date(r.created_at) >= today);
  const images = rows.filter((r) => r.kind === "image");
  const monthName = start.toLocaleDateString("pl-PL", { month: "long", year: "numeric" });

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-grape">Superadmin</p>
          <h1 className="text-3xl font-black">Koszty AI · {monthName}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="btn-primary" href="/panel/admin/platnosci">👛 Płatności</Link>
          <Link className="btn-soft" href="/panel/admin/druk">📦 Druk i wysyłka</Link>
          <Link className="btn-soft" href={`/panel/admin?m=${ym(prev)}`}>
            ← {prev.toLocaleDateString("pl-PL", { month: "long" })}
          </Link>
          {!isCurrent && (
            <Link className="btn-soft" href="/panel/admin">
              Bieżący miesiąc
            </Link>
          )}
        </div>
      </div>

      <InviteForm />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isCurrent && <Stat label="Dzisiaj" value={usd(sum(todayRows))} sub={pln(sum(todayRows))} />}
        <Stat label="W tym miesiącu" value={usd(sum(rows))} sub={pln(sum(rows))} />
        <Stat label="Kolorowanki" value={String(images.length)} sub={images.length ? `średnio ${usd(sum(images) / images.length)} za sztukę` : undefined} />
        <Stat label="Rozmowy i planowanie" value={String(rows.length - images.length)} sub={usd(sum(rows) - sum(images))} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Table title="Rodziny (konta mam)" first="Konto" rows={groupBy(rows, (r) => r.user_email || "—")} />
        <Table
          title="Dzieci"
          first="Dziecko"
          rows={groupBy(rows.filter((r) => r.kid_name), (r) => `${r.kid_name} (${(r.user_email || "").split("@")[0]})`)}
        />
      </div>
      <Table title="Na co idą pieniądze" first="Model i cel" rows={groupBy(rows, (r) => `${r.model} · ${r.purpose}`)} />

      <div className="card overflow-hidden">
        <h2 className="px-5 pt-5 text-lg font-black">Ostatnie wywołania</h2>
        <div className="overflow-x-auto">
          <table className="mt-3 w-full text-sm">
            <tbody>
              {rows.slice(0, 40).map((r) => (
                <tr key={r.id} className="border-t border-line">
                  <td className="whitespace-nowrap px-5 py-2 text-muted">
                    {new Date(r.created_at).toLocaleString("pl-PL", { timeZone: "Europe/Warsaw", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                  </td>
                  <td className="px-3 py-2">
                    {r.kind === "image" ? "🖍️" : r.kind === "puzzle" ? "🧩" : "💬"} {r.purpose}
                  </td>
                  <td className="px-3 py-2 text-muted">{r.kid_name ?? r.user_email}</td>
                  <td className="px-3 py-2 text-muted">{r.model}</td>
                  <td className="whitespace-nowrap px-5 py-2 text-right">{usd(Number(r.cost_usd))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-sm text-muted">
        Kwoty to szacunek z liczby tokenów i cennika ({config.openaiImageModel}, {textModel()}), kurs {PLN} zł/USD. Dokładne rozliczenie jest w panelu {textProvider() === "anthropic" ? "OpenAI i Anthropic" : "OpenAI"}.
      </p>
    </div>
  );
}
