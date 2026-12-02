import Image from "next/image";
import Link from "next/link";
import logo from "../../public/logo.png";

export default function Logo({ href = "/", className = "h-14" }: { href?: string; className?: string }) {
  return (
    <Link href={href} className="inline-flex items-center" aria-label="Fikumiku – strona główna">
      <Image src={logo} alt="Fikumiku" priority className={`${className} w-auto`} sizes="200px" />
    </Link>
  );
}
