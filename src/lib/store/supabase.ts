import type { SupabaseClient } from "@supabase/supabase-js";
import type { Artwork, Kid, Page, Project, Usage } from "../types";
import type { NewKid, NewPage, NewProject, NewUsage, Store } from "./types";

// Production store. Row Level Security in supabase/schema.sql makes sure
// every query only ever sees the logged-in user's rows.
const BUCKET = "fikumiku-obrazki";

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export class SupabaseStore implements Store {
  constructor(private sb: SupabaseClient, private userId: string) {}

  async listKids() {
    return check(await this.sb.from("fk_kids").select("*").order("created_at")) as Kid[];
  }
  async getKid(id: string) {
    return check(await this.sb.from("fk_kids").select("*").eq("id", id).maybeSingle()) as Kid | null;
  }
  async createKid(kid: NewKid) {
    return check(await this.sb.from("fk_kids").insert({ ...kid, user_id: this.userId }).select().single()) as Kid;
  }
  async updateKid(id: string, patch: Partial<NewKid>) {
    check(await this.sb.from("fk_kids").update(patch).eq("id", id));
  }
  async deleteKid(id: string) {
    check(await this.sb.from("fk_kids").delete().eq("id", id));
  }

  async listProjects(filter: { kidId?: string; limit?: number } = {}) {
    let q = this.sb.from("fk_projects").select("*, pages:fk_pages(*)").order("created_at", { ascending: false });
    if (filter.kidId) q = q.eq("kid_id", filter.kidId);
    if (filter.limit) q = q.limit(filter.limit);
    const rows = check(await q) as (Project & { pages: Page[] })[];
    return rows.map(({ pages, ...p }) => {
      const sorted = [...pages].sort((a, b) => a.position - b.position);
      return { ...p, pageCount: sorted.length, cover: sorted.find((pg) => pg.status === "done") ?? null };
    });
  }
  async getProject(id: string) {
    return check(await this.sb.from("fk_projects").select("*").eq("id", id).maybeSingle()) as Project | null;
  }
  async createProject(p: NewProject, pages: NewPage[]) {
    const project = check(
      await this.sb.from("fk_projects").insert({ ...p, user_id: this.userId }).select().single(),
    ) as Project;
    const created = await this.addPages(project.id, pages);
    return { project, pages: created };
  }
  async updateProject(id: string, patch: Partial<NewProject>) {
    check(await this.sb.from("fk_projects").update(patch).eq("id", id));
  }
  async deleteProject(id: string) {
    check(await this.sb.from("fk_projects").delete().eq("id", id));
  }

  async listPages(projectId: string) {
    return check(
      await this.sb.from("fk_pages").select("*").eq("project_id", projectId).order("position"),
    ) as Page[];
  }
  async getPage(id: string) {
    return check(await this.sb.from("fk_pages").select("*").eq("id", id).maybeSingle()) as Page | null;
  }
  async addPages(projectId: string, pages: NewPage[]) {
    if (!pages.length) return [];
    return check(
      await this.sb
        .from("fk_pages")
        .insert(pages.map((pg) => ({ ...pg, project_id: projectId, user_id: this.userId, status: pg.status ?? "pending" })))
        .select(),
    ) as Page[];
  }
  async updatePage(id: string, patch: Partial<Pick<Page, "scene" | "prompt_en" | "status" | "image_path" | "error">>) {
    check(await this.sb.from("fk_pages").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id));
  }
  async deletePage(id: string) {
    check(await this.sb.from("fk_pages").delete().eq("id", id));
  }
  async countKidPagesSince(kidId: string, since: Date) {
    const res = await this.sb
      .from("fk_pages")
      .select("id, fk_projects!inner(kid_id, source)", { count: "exact", head: true })
      .eq("fk_projects.kid_id", kidId)
      .eq("fk_projects.source", "kid")
      .gte("created_at", since.toISOString());
    if (res.error) throw new Error(res.error.message);
    return res.count ?? 0;
  }

  async listArtworks(filter: { kidId?: string; limit?: number } = {}) {
    let q = this.sb.from("fk_artworks").select("*").order("updated_at", { ascending: false });
    if (filter.kidId) q = q.eq("kid_id", filter.kidId);
    q = q.limit(filter.limit ?? 200);
    return check(await q) as Artwork[];
  }
  async getArtwork(id: string) {
    return check(await this.sb.from("fk_artworks").select("*").eq("id", id).maybeSingle()) as Artwork | null;
  }
  async createArtwork(a: Pick<Artwork, "kid_id" | "page_id" | "title" | "image_path">) {
    return check(await this.sb.from("fk_artworks").insert({ ...a, user_id: this.userId }).select().single()) as Artwork;
  }
  async touchArtwork(id: string) {
    check(await this.sb.from("fk_artworks").update({ updated_at: new Date().toISOString() }).eq("id", id));
  }
  async deleteArtwork(id: string) {
    check(await this.sb.from("fk_artworks").delete().eq("id", id));
  }

  async putImage(path: string, data: Buffer, contentType = "image/png") {
    const { error } = await this.sb.storage
      .from(BUCKET)
      .upload(`${this.userId}/${path}`, data, { contentType, upsert: true });
    if (error) throw new Error(error.message);
  }
  async getImage(path: string) {
    const { data, error } = await this.sb.storage.from(BUCKET).download(`${this.userId}/${path}`);
    if (error || !data) return null;
    return Buffer.from(await data.arrayBuffer());
  }
  async deleteImages(paths: string[]) {
    if (paths.length) await this.sb.storage.from(BUCKET).remove(paths.map((p) => `${this.userId}/${p}`));
  }

  async logUsage(u: NewUsage, userEmail: string) {
    check(await this.sb.from("fk_usage").insert({ ...u, user_id: this.userId, user_email: userEmail }));
  }
  async isAdmin() {
    const { data } = await this.sb.rpc("fk_is_admin");
    return data === true;
  }
  async listUsage(since: Date) {
    return check(
      await this.sb.from("fk_usage").select("*").gte("created_at", since.toISOString()).order("created_at", { ascending: false }).limit(10000),
    ) as Usage[];
  }
}
