import { withUser, json, fail } from "@/lib/api";
import { projectPdf } from "@/lib/projectPdf";
import { bookMailHtml, giftMailHtml, sendMail } from "@/lib/mail";
import { getMailbox } from "@/lib/mailbox";
import { claimSend, validEmail } from "@/lib/sentMail";

export const maxDuration = 60;

// Sends the book PDF to the parent's own e-mail, or to someone else (e.g. grandma).
export const POST = withUser<{ id: string }>(async (req, { user, store }, { id }) => {
  const body = (await req.json().catch(() => ({}))) as { to?: string };
  const to = String(body.to ?? "").trim().toLowerCase() || user.email;
  const self = to === user.email.toLowerCase();
  if (!self && !validEmail(to)) return fail("Podaj poprawny e-mail.");

  const out = await projectPdf(store, id);
  if ("error" in out) return fail(out.error, out.status);
  if (out.pdf.byteLength > 35 * 1024 * 1024) return fail("Książeczka jest za duża na maila. Pobierz PDF przyciskiem obok.");
  if (!self) {
    const denied = await claimSend(user, "pdf", to);
    if (denied) return fail(denied, 429);
  }

  const attachment = [{ filename: out.fileName, content: out.pdf }];
  if (self) {
    const mailbox = await getMailbox(user);
    await sendMail(user.email, `Kolorowanka „${out.title}” 🖍️`, bookMailHtml(user.name, out.title, mailbox), attachment, mailbox ? { replyTo: mailbox } : {});
  } else {
    await sendMail(to, `${user.name} przesyła Ci kolorowankę 🖍️`, giftMailHtml(user.name, out.title), attachment, { replyTo: user.email });
  }
  return json({ ok: true, to });
});
