import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import type { NewUsage } from "./store/types";

export interface UsageMeta {
  kid_id?: string | null;
  kid_name?: string | null;
  project_id?: string | null;
  page_id?: string | null;
}

interface Scope {
  log: (e: NewUsage) => Promise<void>;
  meta: UsageMeta;
}

const scope = new AsyncLocalStorage<Scope>();

/** Runs fn with a usage logger; every AI call inside it is recorded with its cost. */
export function withUsage<T>(log: Scope["log"], fn: () => Promise<T>): Promise<T> {
  return scope.run({ log, meta: {} }, fn);
}

/** Adds context (which kid / project / page) to the AI calls that follow. */
export function setUsageMeta(meta: UsageMeta) {
  const s = scope.getStore();
  if (s) Object.assign(s.meta, meta);
}

export async function trackUsage(e: Omit<NewUsage, keyof UsageMeta>) {
  const s = scope.getStore();
  if (!s) return;
  try {
    const m = s.meta;
    await s.log({
      kid_id: m.kid_id ?? null,
      kid_name: m.kid_name ?? null,
      project_id: m.project_id ?? null,
      page_id: m.page_id ?? null,
      ...e,
      cost_usd: Math.round(e.cost_usd * 1e6) / 1e6,
    });
  } catch (err) {
    console.error("trackUsage", err);
  }
}
