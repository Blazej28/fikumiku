import { TTS_MODEL, TTS_VOICE, ttsReady } from "@/lib/tts";
import { config, hasTextAI, imageProviderReady, supabaseEnabled, textModel, textProvider } from "@/lib/config";
import { getStore, requireUser } from "@/lib/auth";

function Row({ ok, title, text }: { ok: boolean; title: string; text: string }) {
  return (
    <div className="flex items-start gap-3 border-b border-line py-4 last:border-0">
      <span className="text-xl">{ok ? "✅" : "⚪"}</span>
      <div>
        <p className="font-bold">{title}</p>
        <p className="text-sm text-muted">{text}</p>
      </div>
    </div>
  );
}

export default async function Settings() {
  const user = await requireUser();
  const isAdmin = await (await getStore(user)).isAdmin();
  const provider = { demo: "rysunki próbne (bez AI)", openai: `OpenAI ${config.openaiImageModel}`, replicate: `Replicate ${config.replicateModel}`, recraft: `Recraft ${config.recraftModel}` }[config.imageProvider];
  return (
    <div className="grid max-w-3xl gap-5">
      <h1 className="text-3xl font-black">Ustawienia</h1>
      <div className="card p-6">
        <h2 className="text-lg font-black">Konto</h2>
        <p className="mt-1">{user.name} · {user.email}</p>
        <form action="/api/auth/logout" method="post"><button className="btn-soft mt-4">Wyloguj się</button></form>
      </div>
      <div className="card p-6">
        <h2 className="text-lg font-black">Usługi</h2>
        <Row ok={supabaseEnabled()} title="Konta i baza danych" text={supabaseEnabled() ? "Supabase: konta, projekty i obrazki są zapisane w chmurze." : "Tryb próbny: dane są zapisywane lokalnie na serwerze. Do publikacji potrzebny jest Supabase."} />
        <Row ok={config.imageProvider !== "demo" && imageProviderReady()} title="Rysowanie kolorowanek" text={isAdmin ? `Model: ${provider}${imageProviderReady() ? "" : " – brakuje klucza API"}.` : imageProviderReady() ? "Fiku rysuje kolorowanki." : "Rysowanie jest chwilowo niedostępne."} />
        <Row ok={hasTextAI()} title="Rozmowa z Fiku" text={hasTextAI() ? (isAdmin ? `${textProvider() === "openai" ? "OpenAI" : "Claude"} (${textModel()}) prowadzi rozmowę i planuje strony książeczek.` : "Fiku rozmawia z dzieckiem i planuje strony książeczek.") : "Bez modelu językowego Fiku rysuje dokładnie to, co dziecko powie, a strony książeczki są prostymi wariantami tematu."} />
        <Row
          ok
          title="Głos"
          text={
            ttsReady()
              ? `Fiku mówi ciepłym, łagodnym głosem${isAdmin ? ` (OpenAI ${TTS_MODEL}, głos „${TTS_VOICE}”, zmiana: TTS_VOICE w Vercel)` : ""}. Mowę dziecka rozpoznaje przeglądarka (najlepiej Chrome, Edge lub Safari).`
              : "Rozpoznawanie mowy i czytanie odpowiedzi działa w przeglądarce (najlepiej Chrome, Edge lub Safari), bez dodatkowych kosztów."
          }
        />
      </div>
    </div>
  );
}
