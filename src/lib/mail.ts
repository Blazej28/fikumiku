import "server-only";

// E-mails go out through Resend (https://resend.com) from the fikumiku.studio domain.
export const MAIL_FROM = process.env.MAIL_FROM ?? "Fikumiku <kontakt@fikumiku.studio>";
export const MAIL_REPLY_TO = process.env.MAIL_REPLY_TO ?? "zdjecia@fikumiku.studio";

export const mailReady = () => Boolean(process.env.RESEND_API_KEY);

export interface Attachment {
  filename: string;
  content: Buffer | Uint8Array;
}

export interface MailOptions {
  replyTo?: string;
  headers?: Record<string, string>;
}

export async function sendMail(to: string, subject: string, html: string, attachments: Attachment[] = [], opts: MailOptions = {}) {
  if (!mailReady()) throw new Error("Wysyłka maili nie jest jeszcze włączona (brak klucza Resend).");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: MAIL_FROM,
      to: [to],
      reply_to: opts.replyTo ?? MAIL_REPLY_TO,
      ...(opts.headers ? { headers: opts.headers } : {}),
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

function frame(inner: string) {
  return `<div style="font-family:Arial,Helvetica,sans-serif;background:#fff8ee;padding:32px 16px;color:#2b2140">
  <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:20px;padding:32px;border:2px solid #ece4d8">
    <img src="https://fikumiku.studio/icon.png" width="64" height="64" alt="Fiku" style="display:block;margin:0 0 12px">
    ${inner}
  </div>
</div>`;
}

const photoHint = (mailbox?: string | null) =>
  mailbox
    ? `<p style="font-size:14px;line-height:1.5;color:#6f6787;margin:0">Chcesz kolorowankę ze zdjęcia? Odpisz na tego maila albo wyślij zdjęcie na <b>${esc(mailbox)}</b>, a Fiku zrobi z niego rysunek do kolorowania.</p>`
    : "";

/** Tells the mom that family sent photos; she chooses in the panel which ones to draw. */
export function familyPhotosHtml(name: string, sender: string, count: number, link: string) {
  return frame(`<h1 style="font-size:22px;margin:0 0 12px">Cześć ${esc(name)}!</h1>
    <p style="font-size:16px;line-height:1.5;margin:0 0 16px"><b>${esc(sender)}</b> ${count === 1 ? "przesłał(a) Ci zdjęcie" : `przesłał(a) Ci ${count} zdjęcia`} na Twój adres do kolorowanek. Nic jeszcze nie rysowaliśmy: wybierz w panelu, z których zdjęć Fiku ma zrobić kolorowanki.</p>
    <p style="margin:0 0 16px"><a href="${esc(link)}" style="display:inline-block;background:#ff8a3d;color:#fff;font-weight:bold;text-decoration:none;padding:12px 20px;border-radius:999px">Zobacz zdjęcia</a></p>
    <p style="font-size:13px;line-height:1.5;color:#6f6787;margin:0">Zdjęcia zostają w panelu, dopóki ich nie usuniesz.</p>`);
}

/** Reply to a photo e-mail: the coloring page(s) are attached as PDF. */
export function photoMailHtml(name: string, opts: { done: number; failed: string[]; link: string; mailbox?: string | null }) {
  const ok = opts.done
    ? `<p style="font-size:16px;line-height:1.5;margin:0 0 16px">${opts.done === 1 ? "Twoje zdjęcie zamieniło się w kolorowankę" : `${opts.done} zdjęcia zamieniły się w kolorowanki`}. PDF do druku jest w załączniku, a wszystkie strony znajdziesz też w <a href="${esc(opts.link)}" style="color:#7c4dff;font-weight:bold">swoim panelu</a>.</p>`
    : "";
  const bad = opts.failed.length
    ? `<p style="font-size:15px;line-height:1.5;margin:0 0 16px">Nie udało się z: ${opts.failed.map(esc).join(", ")}. Najlepiej działa zdjęcie JPG lub PNG, wyraźne i niezbyt ciemne.</p>`
    : "";
  return frame(`<h1 style="font-size:22px;margin:0 0 12px">Cześć ${esc(name)}!${opts.done ? " Gotowe 🖍️" : ""}</h1>${ok}${bad}${photoHint(opts.mailbox)}`);
}

/** Reply when an e-mail had no usable photo (or the daily limit was reached). */
export function noticeMailHtml(name: string, text: string, mailbox?: string | null) {
  return frame(`<h1 style="font-size:22px;margin:0 0 12px">Cześć ${esc(name)}!</h1><p style="font-size:16px;line-height:1.5;margin:0 0 16px">${esc(text)}</p>${photoHint(mailbox)}`);
}

/** Friendly Polish e-mail around the book PDF. */
export function bookMailHtml(name: string, title: string, mailbox?: string | null) {
  return frame(`<h1 style="font-size:22px;margin:0 0 12px">Cześć ${esc(name)}! Twoja kolorowanka jest gotowa</h1>
    <p style="font-size:16px;line-height:1.5;margin:0 0 16px">W załączniku jest książeczka <b>„${esc(title)}”</b> w PDF, gotowa do druku. Miłego kolorowania!</p>${photoHint(mailbox)}`);
}

/** PDF sent by a parent to someone else (grandma, a friend). */
export function giftMailHtml(sender: string, title: string) {
  return frame(`<h1 style="font-size:22px;margin:0 0 12px">${esc(sender)} przesyła Ci kolorowankę</h1>
    <p style="font-size:16px;line-height:1.5;margin:0 0 16px">W załączniku jest <b>„${esc(title)}”</b> w PDF, gotowa do druku. Miłego kolorowania!</p>
    <p style="font-size:14px;line-height:1.5;color:#6f6787;margin:0">Kolorowanka powstała w <a href="https://fikumiku.studio" style="color:#7c4dff">Fikumiku</a>, gdzie dzieci rysują razem z ołówkiem Fiku.</p>`);
}

/** "Turn on" e-mail: the parent replies to it with photos (Reply-To is her personal address). */
export function photoWelcomeHtml(name: string, mailbox: string) {
  return frame(`<h1 style="font-size:22px;margin:0 0 12px">Cześć ${esc(name)}! Kolorowanki z Twoich zdjęć są włączone 📸</h1>
    <p style="font-size:16px;line-height:1.5;margin:0 0 12px">Odpisz na tego maila i dołącz zdjęcie: z wakacji, ulubionego zwierzaka, rodzinnej wycieczki. Fiku zamieni je w kolorowankę i odeśle PDF do druku, zwykle w ciągu minuty lub dwóch.</p>
    <p style="font-size:16px;line-height:1.5;margin:0 0 12px">Zdjęcia możesz też zawsze wysyłać na swój osobisty adres:<br><b style="font-size:18px">${esc(mailbox)}</b><br>Warto dodać go do kontaktów.</p>
    <p style="font-size:14px;line-height:1.5;color:#6f6787;margin:0">Do 3 zdjęć w jednym mailu. Oryginalnych zdjęć nie zapisujemy, zostaje tylko gotowa kolorowanka w Twoim panelu.</p>`);
}

/** Reminder a few days before an occasion, with a link to the ready-made pack. */
export function reminderHtml(name: string, opts: { occasion: string; emoji: string; when: string; days: number; link: string; pages: number }) {
  const inDays = opts.days === 1 ? "jutro" : `za ${opts.days} dni`;
  return frame(`<h1 style="font-size:22px;margin:0 0 12px">Cześć ${esc(name)}! ${opts.emoji} ${esc(opts.occasion)} już ${inDays}</h1>
    <p style="font-size:16px;line-height:1.5;margin:0 0 16px">${esc(opts.occasion)} wypada ${esc(opts.when)}. Fiku ma gotowy pakiet: ${opts.pages} kolorowanek, które możesz zmienić po swojemu i wydrukować w kilka minut.</p>
    <p style="margin:0 0 16px"><a href="${esc(opts.link)}" style="display:inline-block;background:#ff8a3d;color:#fff;font-weight:bold;text-decoration:none;padding:12px 20px;border-radius:999px">Zrób kolorowanki</a></p>
    <p style="font-size:13px;line-height:1.5;color:#6f6787;margin:0">Przypomnienia wyłączysz w panelu, w zakładce Okazje i pakiety.</p>`);
}

/** Gift voucher for another mom (or family): the code adds money to her wallet. */
export function voucherMailHtml(opts: { from: string; name: string; amount: number; code: string; message: string; link: string }) {
  return frame(`<h1 style="font-size:22px;margin:0 0 12px">${opts.name ? `Cześć ${esc(opts.name)}! ` : ""}${esc(opts.from)} podarował(a) Ci bon do Fikumiku 🎁</h1>
    ${opts.message ? `<p style="font-size:16px;line-height:1.5;margin:0 0 16px;padding:12px 16px;background:#fff8ee;border-radius:12px">„${esc(opts.message)}”</p>` : ""}
    <p style="font-size:16px;line-height:1.5;margin:0 0 12px">Bon na <b>${opts.amount} zł</b> do wydania na kolorowanki rysowane przez Fiku: z wyobraźni dziecka, ze zdjęć, na święta i do nauki.</p>
    <p style="font-size:26px;font-weight:bold;letter-spacing:2px;margin:0 0 16px;text-align:center;padding:14px;border:2px dashed #7c4dff;border-radius:14px">${esc(opts.code)}</p>
    <p style="margin:0 0 16px"><a href="${esc(opts.link)}" style="display:inline-block;background:#ff8a3d;color:#fff;font-weight:bold;text-decoration:none;padding:12px 20px;border-radius:999px">Odbierz bon</a></p>
    <p style="font-size:14px;line-height:1.5;color:#6f6787;margin:0">Załóż konto (albo zaloguj się), wejdź w Piórnik i wpisz kod. Bon nie ma terminu ważności.</p>`);
}

/** Receipt for the mom who bought a voucher. */
export function voucherSentHtml(name: string, opts: { amount: number; to: string; code: string }) {
  return frame(`<h1 style="font-size:22px;margin:0 0 12px">Dziękujemy, ${esc(name)}!</h1>
    <p style="font-size:16px;line-height:1.5;margin:0 0 12px">Bon na <b>${opts.amount} zł</b> poleciał na adres <b>${esc(opts.to)}</b>. Kod bonu: <b>${esc(opts.code)}</b> (na wypadek, gdyby mail nie dotarł, możesz go przekazać sama).</p>`);
}
