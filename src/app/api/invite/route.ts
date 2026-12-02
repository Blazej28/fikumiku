import { withUser, json, fail } from "@/lib/api";
import { adminReady, supabaseAdmin } from "@/lib/supabase/admin";
import { claimSend, validEmail } from "@/lib/sentMail";

// A parent (or the superadmin) invites another mom: Supabase creates the account
// and e-mails a link; she clicks it and sets a password on /panel/haslo.
// Parents have a daily limit; the superadmin does not.
export const POST = withUser(async (req, { user, store }) => {
  if (!adminReady()) return fail("Zapraszanie nie jest jeszcze włączone.");
  const b = await req.json();
  const email = String(b.email ?? "").trim().toLowerCase();
  const name = String(b.name ?? "").trim().slice(0, 60);
  if (!validEmail(email)) return fail("Podaj poprawny e-mail.");
  if (email === user.email.toLowerCase()) return fail("To Twój własny adres.");
  if (!(await store.isAdmin())) {
    const denied = await claimSend(user, "invite", email);
    if (denied) return fail(denied, 429);
  }

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const { error } = await supabaseAdmin().auth.admin.inviteUserByEmail(email, {
    redirectTo: `${origin}/auth/confirm?next=/panel/haslo`,
    data: { ...(name ? { name } : {}), invited_by: user.name, referred_by: user.id },
  });
  if (error) {
    if (/already/i.test(error.message)) return fail("Ten e-mail ma już konto w Fikumiku.");
    console.error("invite", error);
    return fail("Nie udało się wysłać zaproszenia: " + error.message);
  }
  return json({ ok: true });
});
