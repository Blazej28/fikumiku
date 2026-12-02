import "server-only";
import { adminReady, supabaseAdmin } from "./supabase/admin";
import { supabaseEnabled } from "./config";
import type { AppUser } from "./types";

// Starter examples: every mom's panel opens with two sample kids (Zosia and Jasio) and copies of the projects from one sample account
// (books, tales, kid drawings, photo pages, activity books), marked "Przykład" (options.demo).
// Only the finished drawings are copied, never the photos they came from, and no AI is called,
// so nothing is charged. Each account gets them once (app_metadata.fk_starter) and may delete them.
// STARTER_SOURCE_EMAIL picks the sample account; STARTER=off turns this off.
const BUCKET = "fikumiku-obrazki";
const SOURCE_EMAIL = (process.env.STARTER_SOURCE_EMAIL ?? "bd4@op.pl").toLowerCase();

type Admin = ReturnType<typeof supabaseAdmin>;
type Row = Record<string, unknown>;

function omit(row: Row, keys: string[]) {
  return Object.fromEntries(Object.entries(row).filter(([k]) => !keys.includes(k)));
}

let sourceId: string | null | undefined;

async function findSource(admin: Admin) {
  if (sourceId !== undefined) return sourceId;
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) return null; // try again next time
    const hit = data.users.find((u) => (u.email ?? "").toLowerCase() === SOURCE_EMAIL);
    if (hit) return (sourceId = hit.id);
    if (data.users.length < 200) break;
  }
  return (sourceId = null);
}

const running = new Map<string, Promise<void>>();

/** Copies the starter examples into this account the first time it opens the panel. Never throws.
 *  The layout and the page render at the same time, so both wait for the same copy. */
export function ensureStarter(user: AppUser) {
  if (user.starter || !supabaseEnabled() || !adminReady() || process.env.STARTER === "off") return Promise.resolve();
  let job = running.get(user.id);
  if (!job) {
    job = seed(user).finally(() => setTimeout(() => running.delete(user.id), 60_000));
    running.set(user.id, job);
  }
  return job;
}

async function seed(user: AppUser) {
  try {
    const admin = supabaseAdmin();
    const { data: got } = await admin.auth.admin.getUserById(user.id);
    const meta = got.user?.app_metadata ?? {};
    if (meta.fk_starter) return;
    const source = await findSource(admin);
    if (!source) return;
    // Mark first, so two tabs opening at once don't both copy.
    await admin.auth.admin.updateUserById(user.id, { app_metadata: { ...meta, fk_starter: new Date().toISOString() } });
    if (source === user.id) return;
    await copyProjects(admin, source, user.id);
  } catch (e) {
    console.error("starter examples", e);
  }
}

const KIDS = [
  { name: "Zosia", age_group: "przedszkolak", avatar: "🦄", color: "#ff8fab", daily_limit: 10 },
  { name: "Jasio", age_group: "przedszkolak", avatar: "🦖", color: "#4cc9f0", daily_limit: 10 },
];

/** Sample kids, unless the account already has kids with these names. Returns name → id. */
async function sampleKids(admin: Admin, to: string) {
  const { data: have } = await admin.from("fk_kids").select("id, name").eq("user_id", to);
  const ids: Record<string, string> = {};
  for (const k of KIDS) {
    const found = (have ?? []).find((h) => h.name.toLowerCase() === k.name.toLowerCase());
    if (found) ids[k.name] = found.id;
    else {
      const { data, error } = await admin.from("fk_kids").insert({ ...k, user_id: to }).select("id").single();
      if (error) throw new Error(error.message);
      ids[k.name] = data.id;
    }
  }
  return ids;
}

async function copyProjects(admin: Admin, from: string, to: string) {
  const kids = await sampleKids(admin, to);
  const { data: srcKids } = await admin.from("fk_kids").select("id, name").eq("user_id", from);
  const { data: projects, error } = await admin.from("fk_projects").select("*, pages:fk_pages(*)").eq("user_id", from).order("created_at");
  if (error) throw new Error(error.message);
  let kidTurn = 0;
  for (const src of (projects ?? []) as (Row & { pages: Row[] })[]) {
    const { pages, options } = src;
    const rest = omit(src, ["id", "user_id", "kid_id", "pages", "options"]);
    // Kid drawings take turns between Jasio and Zosia; the rest keep the sample kid by name.
    const srcKid = (srcKids ?? []).find((k) => k.id === src.kid_id)?.name.toLowerCase();
    const sample = KIDS.find((k) => k.name.toLowerCase() === srcKid)?.name;
    const kidId = src.source === "kid" ? kids[kidTurn++ % 2 === 0 ? "Jasio" : "Zosia"] : sample ? kids[sample] : null;
    const { data: project, error: pErr } = await admin
      .from("fk_projects")
      .insert({ ...rest, user_id: to, kid_id: kidId ?? null, options: { ...(options as Row), demo: true } })
      .select("id")
      .single();
    if (pErr || !project) throw new Error(pErr?.message ?? "project copy failed");
    const rows = await Promise.all(
      pages
        .filter((pg) => pg.status === "done")
        .map(async (page) => {
          const image_path = page.image_path;
          const pg = omit(page, ["id", "project_id", "user_id", "image_path"]);
          let path: string | null = null;
          if (typeof image_path === "string" && image_path) {
            const file = image_path.split("/").pop()!;
            path = `${project.id}/${file}`;
            const { error: cErr } = await admin.storage.from(BUCKET).copy(`${from}/${image_path}`, `${to}/${path}`);
            if (cErr) return null; // drawing gone: skip the page
          }
          return { ...pg, image_path: path, project_id: project.id, user_id: to };
        }),
    );
    const ok = rows.filter((r): r is NonNullable<typeof r> => r !== null);
    if (!ok.length) {
      await admin.from("fk_projects").delete().eq("id", project.id);
      continue;
    }
    const { error: insErr } = await admin.from("fk_pages").insert(ok);
    if (insErr) throw new Error(insErr.message);
  }
}
