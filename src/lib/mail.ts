import "server-only";

// E-mails go out through Resend (https://resend.com) from the fikumiku.studio domain.
export const MAIL_FROM = process.env.MAIL_FROM ?? "Fikumiku <kontakt@fikumiku.studio>";
export const MAIL_REPLY_TO = process.env.MAIL_REPLY_TO ?? "zdjecia@fikumiku.studio";

export const mailReady = () => Boolean(process.env.RESEND_API_KEY);

export interface Attachment {
  filename: string;
  content: Buffer | Uint8Array;
}

export async function sendMail(to: string, subject: string, html: string, attachments: Attachment[] = []) {
  if (!mailReady()) throw new Error("Wysyłka maili nie jest jeszcze włączona (brak klucza Resend).");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: MAIL_FROM,
      to: [to],
      reply_to: MAIL_REPLY_TO,
      subject,
      html,
      attachments: attachments.map((a) => ({ filename: a.filename, content: Buffer.from(a.content).toString("base64") })),
    }),
  });
  if (!res.ok) {
    console.error("resend", res.status, await res.text());
    throw new Error("Nie udało się wysłać maila. Spróbuj za chwilę.");
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Friendly Polish e-mail around the book PDF. */
export function bookMailHtml(name: string, title: string) {
  return `<div style="font-family:Arial,Helvetica,sans-serif;background:#fff8ee;padding:32px 16px;color:#2b2140">
  <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:20px;padding:32px;border:2px solid #ece4d8">
    <img src="https://fikumiku.studio/icon.png" width="64" height="64" alt="Fiku" style="display:block;margin:0 0 12px">
    <h1 style="font-size:22px;margin:0 0 12px">Cześć ${esc(name)}! Twoja kolorowanka jest gotowa</h1>
    <p style="font-size:16px;line-height:1.5;margin:0 0 16px">W załączniku jest książeczka <b>„${esc(title)}”</b> w PDF, gotowa do druku. Miłego kolorowania!</p>
    <p style="font-size:14px;line-height:1.5;color:#6f6787;margin:0">Chcesz kolorowankę ze zdjęcia? Odpisz na tego maila i dołącz zdjęcie, a Fiku zrobi z niego rysunek do kolorowania.</p>
  </div>
</div>`;
}
