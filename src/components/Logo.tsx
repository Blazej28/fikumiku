import Link from "next/link";

export default function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 text-2xl font-black tracking-tight">
      <span className="grid h-9 w-9 place-items-center rounded-2xl bg-sun text-lg shadow-[0_3px_0_#e9b500]">✏️</span>
      <span>
        <span className="text-orange">Fiku</span>
        <span className="text-grape">miku</span>
      </span>
    </Link>
  );
}
