import Link from "next/link";
import Fiku from "./Fiku";
import Icon, { type IconName } from "./Icon";

export default function EmptyState({ title = "Tu jeszcze nic nie ma", text = "Pierwsza kolorowanka powstaje w mniej niż minutę.", href = "/panel/nowa", cta = "Nowa kolorowanka", icon = "plus" }: { title?: string; text?: string; href?: string; cta?: string; icon?: IconName }) {
  return (
    <div className="card relative grid place-items-center overflow-hidden border-dashed px-6 py-14 text-center">
      <div className="relative mb-4">
        <div aria-hidden className="absolute inset-x-0 bottom-0 mx-auto h-24 w-24 rounded-full bg-sun/25" />
        <Fiku size={84} />
      </div>
      <h3 className="font-display text-2xl font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-muted">{text}</p>
      <Link href={href} className="btn-primary mt-6"><Icon name={icon} size={18} strokeWidth={2.4} /> {cta}</Link>
    </div>
  );
}
