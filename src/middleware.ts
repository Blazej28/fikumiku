import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Keeps the Supabase session fresh and sends logged-out visitors to /logowanie.
// In demo mode (no Supabase) it only checks that the session cookie exists;
// the real verification happens on the server in lib/auth.ts.
export async function middleware(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const protectedPath = /^\/(panel|dziecko)(\/|$)/.test(req.nextUrl.pathname);
  let res = NextResponse.next({ request: req });
  let loggedIn = false;

  if (url && key) {
    const sb = createServerClient(url, key, {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    });
    const { data } = await sb.auth.getUser();
    loggedIn = Boolean(data.user);
  } else {
    loggedIn = Boolean(req.cookies.get("fk_session"));
  }

  if (protectedPath && !loggedIn) {
    const to = req.nextUrl.clone();
    to.pathname = "/logowanie";
    return NextResponse.redirect(to);
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|postac/|.*\\.(?:svg|png|jpg|webp)$).*)"],
};
