import type { Artwork, Kid, Page, Project, Usage } from "../types";

export type NewKid = Pick<Kid, "name" | "age_group" | "avatar" | "color" | "daily_limit" | "hero" | "hero_pl">;
export type NewProject = Omit<Project, "id" | "user_id" | "created_at">;
export type NewPage = Pick<Page, "position" | "scene" | "prompt_en"> & { status?: Page["status"] };
export type NewUsage = Omit<Usage, "id" | "user_id" | "user_email" | "created_at">;

// All methods are scoped to the logged-in user.
export interface Store {
  listKids(): Promise<Kid[]>;
  getKid(id: string): Promise<Kid | null>;
  createKid(kid: NewKid): Promise<Kid>;
  updateKid(id: string, patch: Partial<NewKid>): Promise<void>;
  deleteKid(id: string): Promise<void>;

  listProjects(filter?: { kidId?: string; limit?: number }): Promise<(Project & { cover: Page | null; pageCount: number })[]>;
  getProject(id: string): Promise<Project | null>;
  createProject(p: NewProject, pages: NewPage[]): Promise<{ project: Project; pages: Page[] }>;
  updateProject(id: string, patch: Partial<NewProject>): Promise<void>;
  deleteProject(id: string): Promise<void>;

  listPages(projectId: string): Promise<Page[]>;
  getPage(id: string): Promise<Page | null>;
  addPages(projectId: string, pages: NewPage[]): Promise<Page[]>;
  updatePage(id: string, patch: Partial<Pick<Page, "scene" | "prompt_en" | "status" | "image_path" | "error">>): Promise<void>;
  deletePage(id: string): Promise<void>;
  countKidPagesSince(kidId: string, since: Date): Promise<number>;

  listArtworks(filter?: { kidId?: string; limit?: number }): Promise<Artwork[]>;
  getArtwork(id: string): Promise<Artwork | null>;
  createArtwork(a: Pick<Artwork, "kid_id" | "page_id" | "title" | "image_path">): Promise<Artwork>;
  touchArtwork(id: string): Promise<void>;
  deleteArtwork(id: string): Promise<void>;

  putImage(path: string, data: Buffer, contentType?: string): Promise<void>;
  getImage(path: string): Promise<Buffer | null>;
  deleteImages(paths: string[]): Promise<void>;

  logUsage(u: NewUsage, userEmail: string): Promise<void>;
  /** Superadmin sees every family's usage; everyone else only their own. */
  isAdmin(): Promise<boolean>;
  listUsage(since: Date): Promise<Usage[]>;
}
