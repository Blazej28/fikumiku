import Image from "next/image";
import Link from "next/link";
import logo from "../../public/logo.png";

export default function Logo({ href = "/", className = "h-14" }: { href?: string; className?: string }) {
  return (
    <Link href={href} className="inline-flex items-center" aria-label="Fikumiku – strona główna">
      <Image src={logo} alt="Fikumiku" priority className={`${className} w-auto drop-shadow-[0_6px_14px_rgb(124_92_255_/_0.18)] transition duration-300 hover:-rotate-2 hover:scale-[1.03]`} sizes="(min-width: 768px) 420px, 300px" />
    </Link>
  );
}
