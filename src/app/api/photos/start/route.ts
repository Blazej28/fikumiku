import { withUser, json, fail } from "@/lib/api";
import { getMailbox } from "@/lib/mailbox";
import { mailReady, photoWelcomeHtml, sendMail } from "@/lib/mail";

// "Włącz" in the photo tab: sends the parent an e-mail she can simply reply to with photos.
export const POST = withUser(async (_req, { user }) => {
  if (!mailReady()) return fail("Wysyłka maili nie jest jeszcze włączona.");
  const mailbox = await getMailbox(user);
  if (!mailbox) return fail("Kolorowanki ze zdjęć nie są jeszcze włączone. Spróbuj później.");
  await sendMail(user.email, "Wyślij zdjęcie, a Fiku zrobi kolorowankę 📸", photoWelcomeHtml(user.name, mailbox), [], { replyTo: mailbox });
  return json({ ok: true, to: user.email, mailbox });
});
