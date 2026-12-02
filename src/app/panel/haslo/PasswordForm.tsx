"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

const SUPABASE = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);

export default function PasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Hasło musi mieć co najmniej 8 znaków.");
    if (password !== repeat) return setError("Hasła się różnią.");
    if (!SUPABASE) return setError("W trybie próbnym hasło ustawia się przy rejestracji.");
    setBusy(true);
    const { error } = await supabaseBrowser().auth.updateUser({ password });
    setBusy(false);
    if (error) return setError("Nie udało się zapisać hasła: " + error.message);
    router.push("/panel");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="card grid gap-4 p-6">
      <div>
        <label className="label" htmlFor="pw">Nowe hasło</label>
        <input id="pw" type="password" className="input" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="pw2">Powtórz hasło</label>
        <input id="pw2" type="password" className="input" autoComplete="new-password" minLength={8} required value={repeat} onChange={(e) => setRepeat(e.target.value)} />
      </div>
      {error && <p className="text-sm font-bold text-berry">{error}</p>}
      <button className="btn-primary" disabled={busy}>{busy ? "Zapisuję…" : "Zapisz hasło"}</button>
    </form>
  );
}
