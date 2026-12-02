import { withUser, json, fail } from "@/lib/api";
import { projectPdf } from "@/lib/projectPdf";
import { bookMailHtml, sendMail } from "@/lib/mail";

export const maxDuration = 60;

// Sends the book PDF to the logged-in parent's own e-mail address.
export const POST = withUser<{ id: string }>(async (_req, { user, store }, { id }) => {
  const out = await projectPdf(store, id);
  if ("error" in out) return fail(out.error, out.status);
  if (out.pdf.byteLength > 35 * 1024 * 1024) return fail("Książeczka jest za duża na maila. Pobierz PDF przyciskiem obok.");
  await sendMail(user.email, `Kolorowanka „${out.title}” 🖍️`, bookMailHtml(user.name, out.title), [{ filename: out.fileName, content: out.pdf }]);
  return json({ ok: true, to: user.email });
});
