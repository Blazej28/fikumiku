import "server-only";
import { randomUUID } from "crypto";
import sharp from "sharp";
import { supabaseAdmin } from "./supabase/admin";
import { SupabaseStore } from "./store/supabase";
import { photoToLineArt } from "./images/providers";
import { toPrintableLineArt } from "./images/process";
import { projectPdf } from "./projectPdf";
import { MAIL_REPLY_TO, noticeMailHtml, photoMailHtml, sendMail } from "./mail";
import { MAIL_DOMAIN, mailboxAddress } from "./mailbox";
import { setUsageMeta, withUsage } from "./usage";
import { AGE_GROUPS, type AgeGroup, type Kid } from "./types";

// Photos e-mailed to a parent's personal address (kasia-x7k2@fikumiku.studio)
// become coloring pages. The original photo is only held in memory, never stored.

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

const MAX_PHOTOS = 3;
const MAX_BYTES = 20 * 1024 * 1024;
const PER_DAY = Number(process.env.MAIL_PHOTOS_PER_DAY ?? 10);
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

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const today = await admin
    .from("fk_pages")
    .select("id, fk_projects!inner(source)", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("fk_projects.source", "mail")
    .gte("created_at", since);
  const left = PER_DAY - (today.count ?? 0);

  const list = await resend<{ data: ReceivedAttachment[] }>(`/emails/receiving/${mail.email_id}/attachments`);
  const photos = list.data.filter((a) => a.content_type?.startsWith("image/") && (a.size ?? 0) <= MAX_BYTES).slice(0, Math.min(MAX_PHOTOS, Math.max(left, 0)));

  if (!photos.length) {
    const text =
      left <= 0
        ? `Na dziś to już wszystkie kolorowanki ze zdjęć (limit ${PER_DAY} na dobę). Wyślij zdjęcie jutro, a Fiku chętnie je narysuje.`
        : "Nie znalazłem zdjęcia w Twojej wiadomości. Dołącz zdjęcie JPG lub PNG jako załącznik i wyślij jeszcze raz.";
    await reply("Kolorowanka ze zdjęcia", noticeMailHtml(name, text, mailbox));
    await mark({ user_id: user.id, status: left <= 0 ? "limit" : "no-photo" });
    return;
  }

  const store = new SupabaseStore(admin, user.id);
  const kid = ((await admin.from("fk_kids").select("*").eq("user_id", user.id).order("created_at").limit(1)).data?.[0] ?? null) as Kid | null;
  const age: AgeGroup = kid?.age_group ?? "przedszkolak";
  const subject = (mail.subject ?? "").replace(/^\s*((re|fwd?|odp|pd)\s*:\s*)+/i, "").trim();

  await withUsage(
    (u) => store.logUsage(u, user.email!),
    async () => {
      const { project, pages } = await store.createProject(
        {
          kid_id: kid?.id ?? null,
          title: subject.slice(0, 80) || "Kolorowanka ze zdjęcia",
          theme: "zdjęcie",
          style_id: "grube-kontury",
          age_group: age,
          format: "a4",
          options: { titlePage: false, blankBacks: false, border: 0, instructions: "" },
          source: "mail",
        },
        photos.map((p, i) => ({ position: i, scene: `Ze zdjęcia: ${p.filename ?? "zdjęcie"}`, prompt_en: "photo" })),
      );

      const failed: string[] = [];
      for (const [i, photo] of photos.entries()) {
        const page = pages.find((p) => p.position === i)!;
        setUsageMeta({ project_id: project.id, page_id: page.id, kid_id: kid?.id ?? null, kid_name: kid?.name ?? null });
        await store.updatePage(page.id, { status: "generating" });
        try {
          const raw = Buffer.from(await (await fetch(photo.download_url)).arrayBuffer());
          const img = sharp(raw).rotate();
          const { width = 1, height = 1 } = await img.metadata();
          const png = await img.resize(1536, 1536, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
          const ageHint = AGE_GROUPS.find((a) => a.id === age)?.hint ?? "";
          const art = await photoToLineArt(png, { portrait: height >= width, ageHint, seed: page.id });
          const imagePath = `${project.id}/${page.id}-${randomUUID().slice(0, 8)}.png`;
          await store.putImage(imagePath, await toPrintableLineArt(art, "a4"));
          await store.updatePage(page.id, { status: "done", image_path: imagePath });
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          console.error("inbound photo", message);
          failed.push(photo.filename ?? `zdjęcie ${i + 1}`);
          await store.updatePage(page.id, { status: "error", error: message.slice(0, 500) });
        }
      }

      const done = photos.length - failed.length;
      const pdf = done ? await projectPdf(store, project.id) : null;
      await reply(
        done ? `Kolorowanka ze zdjęcia gotowa 🖍️` : "Nie udało się zrobić kolorowanki",
        photoMailHtml(name, { done, failed, link: `${SITE}/panel/projekty/${project.id}`, mailbox }),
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
