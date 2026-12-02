import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import type { Artwork, Kid, Page, Project, Usage } from "../types";
import type { NewKid, NewPage, NewProject, NewUsage, Store } from "./types";

// Development store: one JSON file + an images folder. Not for Vercel
// (read-only disk) – there the Supabase store is used.

export interface LocalUser {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  created_at: string;
}

interface Db {
  users: LocalUser[];
  kids: Kid[];
  projects: Project[];
  pages: Page[];
  usage?: Usage[];
  artworks?: Artwork[];
}

export const DATA_DIR = process.env.FIKUMIKU_DATA_DIR ?? path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "db.json");
const IMG_DIR = path.join(DATA_DIR, "images");

let queue: Promise<unknown> = Promise.resolve();

async function readDb(): Promise<Db> {
  try {
    return JSON.parse(await fs.readFile(DB_FILE, "utf8")) as Db;
  } catch {
    return { users: [], kids: [], projects: [], pages: [] };
  }
}

// Serialise writes so parallel requests don't overwrite each other.
export function withDb<T>(fn: (db: Db) => T | Promise<T>, write = false): Promise<T> {
  const run = queue.then(async () => {
    const db = await readDb();
    const result = await fn(db);
    if (write) {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const tmp = DB_FILE + "." + randomUUID() + ".tmp";
      await fs.writeFile(tmp, JSON.stringify(db, null, 1));
      await fs.rename(tmp, DB_FILE);
    }
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

const now = () => new Date().toISOString();

function safeImagePath(p: string): string {
  const full = path.resolve(IMG_DIR, p);
  if (!full.startsWith(path.resolve(IMG_DIR) + path.sep)) throw new Error("bad path");
  return full;
}

export class LocalStore implements Store {
  constructor(private userId: string) {}

  listKids() {
    return withDb((db) => db.kids.filter((k) => k.user_id === this.userId));
  }
  getKid(id: string) {
    return withDb((db) => db.kids.find((k) => k.id === id && k.user_id === this.userId) ?? null);
  }
  createKid(kid: NewKid) {
    return withDb((db) => {
      const k: Kid = { ...kid, id: randomUUID(), user_id: this.userId, created_at: now() };
      db.kids.push(k);
      return k;
    }, true);
  }
  updateKid(id: string, patch: Partial<NewKid>) {
    return withDb((db) => {
      const k = db.kids.find((x) => x.id === id && x.user_id === this.userId);
      if (k) Object.assign(k, patch);
    }, true);
  }
  deleteKid(id: string) {
    return withDb((db) => {
      db.kids = db.kids.filter((k) => !(k.id === id && k.user_id === this.userId));
      db.artworks = (db.artworks ?? []).filter((a) => !(a.kid_id === id && a.user_id === this.userId));
      db.projects.forEach((p) => {
        if (p.kid_id === id && p.user_id === this.userId) p.kid_id = null;
      });
    }, true);
  }

  listProjects(filter: { kidId?: string; limit?: number } = {}) {
    return withDb((db) => {
      let list = db.projects
        .filter((p) => p.user_id === this.userId && (!filter.kidId || p.kid_id === filter.kidId))
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
      if (filter.limit) list = list.slice(0, filter.limit);
      return list.map((p) => {
        const pages = db.pages.filter((pg) => pg.project_id === p.id).sort((a, b) => a.position - b.position);
        return { ...p, pageCount: pages.length, cover: pages.find((pg) => pg.status === "done") ?? null };
      });
    });
  }
  getProject(id: string) {
    return withDb((db) => db.projects.find((p) => p.id === id && p.user_id === this.userId) ?? null);
  }
  createProject(p: NewProject, pages: NewPage[]) {
    return withDb((db) => {
      const project: Project = { ...p, id: randomUUID(), user_id: this.userId, created_at: now() };
      db.projects.push(project);
      const created = pages.map((pg) => this.makePage(project.id, pg));
      db.pages.push(...created);
      return { project, pages: created };
    }, true);
  }
  private makePage(projectId: string, pg: NewPage): Page {
    return {
      ...pg,
      id: randomUUID(),
      project_id: projectId,
      user_id: this.userId,
      status: pg.status ?? "pending",
      image_path: null,
      error: null,
      created_at: now(),
      updated_at: now(),
    };
  }
  updateProject(id: string, patch: Partial<NewProject>) {
    return withDb((db) => {
      const p = db.projects.find((x) => x.id === id && x.user_id === this.userId);
      if (p) Object.assign(p, patch);
    }, true);
  }
  deleteProject(id: string) {
    return withDb((db) => {
      db.projects = db.projects.filter((p) => !(p.id === id && p.user_id === this.userId));
      db.pages = db.pages.filter((pg) => !(pg.project_id === id && pg.user_id === this.userId));
    }, true);
  }

  listPages(projectId: string) {
    return withDb((db) =>
      db.pages
        .filter((p) => p.project_id === projectId && p.user_id === this.userId)
        .sort((a, b) => a.position - b.position),
    );
  }
  getPage(id: string) {
    return withDb((db) => db.pages.find((p) => p.id === id && p.user_id === this.userId) ?? null);
  }
  addPages(projectId: string, pages: NewPage[]) {
    return withDb((db) => {
      const created = pages.map((pg) => this.makePage(projectId, pg));
      db.pages.push(...created);
      return created;
    }, true);
  }
  updatePage(id: string, patch: Partial<Pick<Page, "scene" | "prompt_en" | "status" | "image_path" | "error">>) {
    return withDb((db) => {
      const p = db.pages.find((x) => x.id === id && x.user_id === this.userId);
      if (p) Object.assign(p, patch, { updated_at: now() });
    }, true);
  }
  deletePage(id: string) {
    return withDb((db) => {
      db.pages = db.pages.filter((p) => !(p.id === id && p.user_id === this.userId));
    }, true);
  }
  countKidPagesSince(kidId: string, since: Date) {
    return withDb((db) => {
      const ids = new Set(db.projects.filter((p) => p.kid_id === kidId && p.source === "kid").map((p) => p.id));
      return db.pages.filter((p) => ids.has(p.project_id) && p.created_at >= since.toISOString()).length;
    });
  }

  listArtworks(filter: { kidId?: string; limit?: number } = {}) {
    return withDb((db) =>
      (db.artworks ?? [])
        .filter((a) => a.user_id === this.userId && (!filter.kidId || a.kid_id === filter.kidId))
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
        .slice(0, filter.limit ?? 200),
    );
  }
  getArtwork(id: string) {
    return withDb((db) => (db.artworks ?? []).find((a) => a.id === id && a.user_id === this.userId) ?? null);
  }
  createArtwork(a: Pick<Artwork, "kid_id" | "page_id" | "title" | "image_path">) {
    return withDb((db) => {
      const art: Artwork = { ...a, id: randomUUID(), user_id: this.userId, created_at: now(), updated_at: now() };
      (db.artworks ??= []).push(art);
      return art;
    }, true);
  }
  touchArtwork(id: string) {
    return withDb((db) => {
      const a = (db.artworks ?? []).find((x) => x.id === id && x.user_id === this.userId);
      if (a) a.updated_at = now();
    }, true);
  }
  deleteArtwork(id: string) {
    return withDb((db) => {
      db.artworks = (db.artworks ?? []).filter((a) => !(a.id === id && a.user_id === this.userId));
    }, true);
  }

  async putImage(p: string, data: Buffer) {
    const full = safeImagePath(p);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, data);
  }
  async getImage(p: string) {
    try {
      return await fs.readFile(safeImagePath(p));
    } catch {
      return null;
    }
  }
  async deleteImages(paths: string[]) {
    await Promise.all(paths.map((p) => fs.rm(safeImagePath(p), { force: true })));
  }

  async logUsage(u: NewUsage, userEmail: string) {
    await withDb((db) => {
      (db.usage ??= []).push({ ...u, id: randomUUID(), user_id: this.userId, user_email: userEmail, created_at: now() } as Usage);
    }, true);
  }
  async isAdmin() {
    return true; // demo mode: whoever runs it locally is the admin
  }
  async listUsage(since: Date) {
    return withDb((db) => (db.usage ?? []).filter((u) => new Date(u.created_at) >= since));
  }
}
