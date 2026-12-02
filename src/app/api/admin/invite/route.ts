import { withUser, json, fail } from "@/lib/api";
import { adminReady, supabaseAdmin } from "@/lib/supabase/admin";

// Superadmin invites a parent: Supabase creates the account and e-mails a link;
// the parent clicks it and sets a password on /panel/haslo.
export const POST = withUser(async (req, { store }) => {
  if (!(await store.isAdmin())) return fail("Brak uprawnień.", 403);
  if (!adminReady()) return fail("Zapraszanie wymaga klucza SUPABASE_SERVICE_ROLE_KEY w Vercelu.");
  const b = await req.json();
  const email = String(b.email ?? "").trim().toLowerCase();
  const name = String(b.name ?? "").trim().slice(0, 60);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Podaj poprawny e-mail.");

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const { error } = await supabaseAdmin().auth.admin.inviteUserByEmail(email, {
    redirectTo: `${origin}/auth/confirm?next=/panel/haslo`,
    data: name ? { name } : undefined,
  });
  if (error) {
    if (/already/i.test(error.message)) return fail("Ten e-mail ma już konto w Fikumiku.");
    console.error("invite", error);
    return fail("Nie udało się wysłać zaproszenia: " + error.message);
  }
  return json({ ok: true });
});
