import Fiku, { type FikuMood } from "@/components/Fiku";
import Logo from "@/components/Logo";

export const metadata = { title: "Fiku – animacje" };

const MOODS: { mood: FikuMood; label: string; note: string }[] = [
  { mood: "idle", label: "Czeka", note: "oddycha, mruga, iskierki migoczą" },
  { mood: "listening", label: "Słucha", note: "gdy dziecko mówi do mikrofonu" },
  { mood: "thinking", label: "Myśli", note: "gdy czeka na odpowiedź" },
  { mood: "talking", label: "Mówi", note: "rusza buzią, gdy czyta odpowiedź" },
  { mood: "drawing", label: "Rysuje", note: "gdy powstaje kolorowanka" },
  { mood: "happy", label: "Cieszy się", note: "gdy kolorowanka jest gotowa" },
];

export default function FikuPreview() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <Logo className="h-14" />
      <h1 className="mt-6 text-3xl font-black">Fiku w akcji</h1>
      <p className="mt-1 text-muted">Wszystkie nastroje ołówka, które widzi dziecko.</p>
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {MOODS.map((m) => (
          <div key={m.mood} className="card flex flex-col items-center gap-3 pt-10 text-center">
            <Fiku mood={m.mood} size={130} />
            <div>
              <p className="font-black">{m.label}</p>
              <p className="text-sm text-muted">{m.note}</p>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
