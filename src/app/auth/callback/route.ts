import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

// Supabase redirects here after Google sign-in or e-mail confirmation.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (code) {
    const sb = await supabaseServer();
    await sb.auth.exchangeCodeForSession(code);
  }
  return NextResponse.redirect(new URL("/panel", url.origin));
}
