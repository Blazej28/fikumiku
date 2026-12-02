"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

const SUPABASE = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);

// "Mama poleca mamę": /logowanie?polecenie=<id of the mom who shared the link>.
function referral(): { referred_by?: string } {
  const id = new URLSearchParams(location.search).get("polecenie") ?? "";
  return /^[0-9a-f-]{36}$/i.test(id) ? { referred_by: id } : {};
}

// Google sign-in stays hidden until the Google provider is enabled in Supabase (then set NEXT_PUBLIC_GOOGLE_LOGIN=1).
const GOOGLE_LOGIN = process.env.NEXT_PUBLIC_GOOGLE_LOGIN === "1";

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [register, setRegister] = useState(params.get("tryb") === "rejestracja");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setInfo("");
    try {
      if (SUPABASE) {
        const sb = supabaseBrowser();
        if (register) {
          const { data, error } = await sb.auth.signUp({
            email,
            password,
            options: { data: { name, ...referral() }, emailRedirectTo: `${location.origin}/auth/callback` },
          });
          if (error) throw error;
          if (!data.session) {
            setInfo("Sprawdź skrzynkę e-mail i kliknij link, żeby potwierdzić konto.");
            return;
          }
        } else {
          const { error } = await sb.auth.signInWithPassword({ email, password });
          if (error) throw new Error("Nieprawidłowy e-mail lub hasło.");
        }
      } else {
        const res = await fetch(register ? "/api/auth/register" : "/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
      }
      router.push("/panel");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nie udało się.");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    await supabaseBrowser().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback` },
    });
  }

  return (
    <div className="card p-6 sm:p-8">
      {params.get("polecenie") && (
        <p className="mb-4 rounded-2xl bg-mint-soft px-4 py-3 text-sm font-bold">🎁 Znajoma poleciła Ci Fikumiku. Po pierwszym doładowaniu piórnika obie dostaniecie bonus.</p>
      )}
      <div className="mb-6 grid grid-cols-2 rounded-full bg-cream p-1 font-bold">
        {["Logowanie", "Nowe konto"].map((label, i) => (
          <button
            key={label}
            type="button"
            onClick={() => setRegister(i === 1)}
            className={`rounded-full py-2 ${register === (i === 1) ? "bg-paper shadow text-ink" : "text-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="grid gap-4">
        {register && (
          <div>
            <label className="label" htmlFor="name">Jak masz na imię?</label>
            <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="np. Kasia" />
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">E-mail</label>
          <input id="email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="password">Hasło</label>
          <input id="password" type="password" required minLength={8} className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={register ? "new-password" : "current-password"} />
        </div>
        {error && <p className="rounded-2xl bg-berry/10 px-4 py-2 text-sm font-semibold text-berry">{error}</p>}
        {info && <p className="rounded-2xl bg-mint-soft px-4 py-2 text-sm font-semibold text-mint">{info}</p>}
        <button className="btn-primary" disabled={busy}>{busy ? "Chwileczkę…" : register ? "Załóż konto" : "Zaloguj się"}</button>
        {register && (
          <p className="text-center text-xs text-muted">
            Zakładając konto, akceptujesz <a href="/regulamin" target="_blank" className="font-bold underline">regulamin</a> i{" "}
            <a href="/polityka-prywatnosci" target="_blank" className="font-bold underline">politykę prywatności</a>.
          </p>
        )}
      </form>
      {SUPABASE && GOOGLE_LOGIN && (
        <>
          <div className="my-5 flex items-center gap-3 text-sm text-muted"><span className="h-px flex-1 bg-line" />albo<span className="h-px flex-1 bg-line" /></div>
          <button type="button" onClick={google} className="btn-soft w-full">Zaloguj przez Google</button>
        </>
      )}
      {!SUPABASE && (
        <p className="mt-5 rounded-2xl bg-sun/30 px-4 py-2 text-xs text-ink">Tryb próbny: konta są zapisywane tylko na tym komputerze.</p>
      )}
    </div>
  );
}
