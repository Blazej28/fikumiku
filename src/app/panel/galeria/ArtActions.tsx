"use client";
import { useRouter } from "next/navigation";

export default function ArtActions({ id, src }: { id: string; src: string }) {
  const router = useRouter();
  async function remove() {
    if (!window.confirm("Usunąć tę pracę z galerii?")) return;
    await fetch(`/api/artworks/${id}`, { method: "DELETE" });
    router.refresh();
  }
  return (
    <div className="mt-2 flex items-center gap-2 px-1 pb-1">
      <a href={`${src}&download=1`} className="btn-soft px-3 py-1.5 text-sm">⬇ Pobierz</a>
      <button onClick={remove} className="text-sm text-muted underline">Usuń</button>
    </div>
  );
}
