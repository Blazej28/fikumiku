import "server-only";
import { NextResponse } from "next/server";
import { apiContext } from "./auth";
import { withUsage } from "./usage";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

type Ctx = NonNullable<Awaited<ReturnType<typeof apiContext>>>;

/** Wraps a route handler: requires login and turns thrown errors into JSON. */
export function withUser<P>(handler: (req: Request, ctx: Ctx, params: P) => Promise<Response>) {
  return async (req: Request, { params }: { params: Promise<P> }) => {
    const ctx = await apiContext();
    if (!ctx) return fail("Zaloguj się ponownie.", 401);
    try {
      return await withUsage((u) => ctx.store.logUsage(u, ctx.user.email), async () => handler(req, ctx, await params));
    } catch (e) {
      console.error(e);
      return fail(e instanceof Error ? e.message : "Coś poszło nie tak.", 500);
    }
  };
}
