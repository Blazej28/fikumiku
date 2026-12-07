import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { SupabaseStore } from "./store/supabase";
import { projectPdf } from "./projectPdf";
import { MAIL_REPLY_TO, familyPhotosHtml, noticeMailHtml, photoMailHtml, sendMail } from "./mail";
import { MAIL_DOMAIN, mailboxAddress } from "./mailbox";
import { withUsage } from "./usage";
import { fundsProblem } from "./billing";
import { keepPhotos, libraryProblem, limitMessage, once, saveInboxPhotos } from "./photoInbox";
import { MAX_PHOTOS, MAX_PHOTO_BYTES, PHOTOS_PER_DAY, makePhotoBook, photosLeftToday } from "./photoBook";

// Photos e-mailed to a parent's personal address (kasia-7k2q@fikumiku.studio)
// from the mom herself become coloring pages at once (and the photos are kept in her library).
// Photos from anyone else wait in her photo library in the panel until she picks or deletes them.

export interface ReceivedEmail {
  email_id: string;
  from: string;
  to?: string[];
  cc?: string[];
  received_for?: string[];
  subject?: string;
  message_id?: string;
}

interface ReceivedAttachment {
  id: string;
  filename?: string;
  content_type?: string;
  size?: number;
  download_url: string;
}

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fikumiku.studio";

const address = (s: string) => (s.match(/<([^>]+)>/)?.[1] ?? s).trim().toLowerCase();

async function resend<T>(path: string): Promise<T> {
  const res = await fetch(`https://api.resend.com${path}`, { headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` } });
  if (!res.ok) throw new Error(`Resend ${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

export async function handleInbound(mail: ReceivedEmail) {
  const admin = supabaseAdmin();
  const mark = (fields: { user_id?: string | null; status: string; detail?: string }) =>
    admin.from("fk_inbound").update(fields).eq("email_id", mail.email_id);

  // Resend can deliver the same webhook twice: handle every e-mail once.
  const first = await admin.from("fk_inbound").insert({ email_id: mail.email_id });
  if (first.error) {
    if (first.error.code === "23505") return;
    throw new Error(first.error.message);
  }

  const aliases = [...(mail.received_for ?? []), ...(mail.to ?? []), ...(mail.cc ?? [])]
    .map(address)
    .filter((a) => a.endsWith(`@${MAIL_DOMAIN}`))
    .map((a) => a.slice(0, -MAIL_DOMAIN.length - 1));
  // The Resend account (and its "email.received" webhook) is shared with other apps (MiSK:
  // @dokumenty.mojasuperksiegowa.pl). Mail not sent to a Fikumiku address is not ours: leave it alone.
  if (!aliases.length) {
    await mark({ status: "other-domain" });
    return;
  }
  const box = aliases.length
    ? (await admin.from("fk_mailboxes").select("user_id, alias").in("alias", aliases).limit(1)).data?.[0]
    : undefined;
  if (!box) {
    await forwardToTeam(mail);
    await mark({ status: "forwarded" });
    return;
  }

  const { data } = await admin.auth.admin.getUserById(box.user_id);
  const user = data.user;
  if (!user?.email) {
    await mark({ user_id: box.user_id, status: "no-user" });
    return;
  }
  const meta = user.user_metadata ?? {};
  const name = (meta.name as string) || (meta.full_name as string) || user.email.split("@")[0];
  const mailbox = mailboxAddress(box.alias);
  // Replies always go to the account's own e-mail, never to whoever sent the photo.
  const reply = (subject: string, html: string, attachments: { filename: string; content: Uint8Array }[] = []) =>
    sendMail(user.email!, subject, html, attachments, {
      replyTo: mailbox,
      headers: mail.message_id ? { "In-Reply-To": mail.message_id, References: mail.message_id } : undefined,
    });

  const list = await resend<{ data: ReceivedAttachment[] }>(`/emails/receiving/${mail.email_id}/attachments`);
  const sender = address(mail.from);

  // Someone else (aunt, grandma) sent photos: keep them for the mom to choose, draw nothing yet.
  if (sender !== user.email.toLowerCase()) {
    const images = list.data.filter((a) => a.content_type?.startsWith("image/") && (a.size ?? 0) <= MAX_PHOTO_BYTES);
    const { saved, full, limit } = images.length
      ? await saveInboxPhotos(
          admin,
          user.id,
          sender,
          images.map((p, i) => ({ name: p.filename ?? `zdjęcie ${i + 1}`, load: async () => Buffer.from(await (await fetch(p.download_url)).arrayBuffer()) })),
          { perMail: true },
        )
      : { saved: 0, full: false, limit: 0 };
    if (saved) await sendMail(user.email, `${sender} przesyła Ci zdjęcia 📸`, familyPhotosHtml(name, sender, saved, `${SITE}/panel/zdjecia`), [], { replyTo: mailbox });
    // The library is full: tell the mom (never the sender) that photos were not kept.
    if (full) {
      await sendMail(user.email, "Brak miejsca na nowe zdjęcia", noticeMailHtml(name, `${sender} przesłał(a) Ci zdjęcia, ale nie wszystkie się zmieściły. ${limitMessage(limit)}`, mailbox), [], { replyTo: mailbox });
    }
    await mark({ user_id: user.id, status: saved ? "inbox" : full ? "limit" : "no-photo", detail: sender });
    return;
  }

  const left = await photosLeftToday(admin, user.id);
  const photos = list.data.filter((a) => a.content_type?.startsWith("image/") && (a.size ?? 0) <= MAX_PHOTO_BYTES).slice(0, Math.min(MAX_PHOTOS, left));

  if (!photos.length) {
    const text =
      left <= 0
        ? `Na dziś to już wszystkie kolorowanki ze zdjęć (limit ${PHOTOS_PER_DAY} na dobę). Wyślij zdjęcie jutro, a Fiku chętnie je narysuje.`
        : "Nie znalazłem zdjęcia w Twojej wiadomości. Dołącz zdjęcie JPG lub PNG jako załącznik i wyślij jeszcze raz.";
    await reply("Kolorowanka ze zdjęcia", noticeMailHtml(name, text, mailbox));
    await mark({ user_id: user.id, status: left <= 0 ? "limit" : "no-photo" });
    return;
  }

  const full = await libraryProblem(admin, user.id, photos.length);
  if (full) {
    await reply("Brak miejsca na nowe zdjęcia", noticeMailHtml(name, `Nie zrobiliśmy kolorowanki, bo zdjęcia nie zmieszczą się w Twojej bibliotece. ${full}`, mailbox));
    await mark({ user_id: user.id, status: "limit" });
    return;
  }

  const noFunds = await fundsProblem({ pages: photos.length, userId: user.id, email: user.email });
  if (noFunds) {
    await reply(
      "Kolorowanka ze zdjęcia czeka na doładowanie",
      noticeMailHtml(name, `${noFunds} Kredki doładujesz na ${SITE}/panel/piornik, a potem wyślij zdjęcie jeszcze raz.`, mailbox),
    );
    await mark({ user_id: user.id, status: "no-funds" });
    return;
  }

  const store = new SupabaseStore(admin, user.id);
  const subject = (mail.subject ?? "").replace(/^\s*((re|fwd?|odp|pd)\s*:\s*)+/i, "").trim();
  const generic = /^(kolorowanka|fikumiku|włącz|zdj)/i.test(subject);

  await withUsage(
    (u) => store.logUsage(u, user.email!),
    async () => {
      const inputs = photos.map((p, i) => ({
        name: p.filename ?? `zdjęcie ${i + 1}`,
        load: once(async () => Buffer.from(await (await fetch(p.download_url)).arrayBuffer())),
      }));
      const { projectId, done, failed } = await makePhotoBook(admin, store, user.id, inputs, generic ? "" : subject);
      await keepPhotos(admin, user.id, user.email!, inputs, projectId).catch((e) => console.error("keep photos", e));
      const pdf = done ? await projectPdf(store, projectId) : null;
      await reply(
        done ? `Kolorowanka ze zdjęcia gotowa 🖍️` : "Nie udało się zrobić kolorowanki",
        photoMailHtml(name, { done, failed, link: `${SITE}/panel/projekty/${projectId}`, mailbox }),
        pdf && !("error" in pdf) ? [{ filename: pdf.fileName, content: pdf.pdf }] : [],
      );
      await mark({ user_id: user.id, status: done ? "done" : "failed", detail: failed.join(", ").slice(0, 500) || undefined });
    },
  );
}

/** Mail to kontakt@ and other unknown addresses goes to the team inbox, if one is set. */
async function forwardToTeam(mail: ReceivedEmail) {
  const to = process.env.MAIL_FORWARD_TO;
  if (!to) return;
  const full = await resend<{ text?: string | null; html?: string | null }>(`/emails/receiving/${mail.email_id}`).catch(() => null);
  const intro = `<p style="color:#6f6787;font-size:13px">Od: ${escape(mail.from)}<br>Do: ${escape((mail.to ?? []).join(", "))}</p><hr>`;
  const body = full?.html ?? `<pre style="white-space:pre-wrap">${escape(full?.text ?? "(brak treści)")}</pre>`;
  await sendMail(to, `[Fikumiku] ${mail.subject ?? "(bez tematu)"}`, intro + body, [], { replyTo: address(mail.from) || MAIL_REPLY_TO });
}

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
