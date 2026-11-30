import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "./env";
import type { Database } from "./types";

const AUTH_ROUTES = ["/sign-in", "/sign-up"];
// /api/demo-receiver is a deliberately public sink so webhook deliveries can be demonstrated end to end.
// /api/v1 authenticates with an API key, not a browser session, so the cookie gate must not apply to it.
const PUBLIC_PREFIXES = ["/design", "/auth", "/api/demo-receiver", "/api/v1"];

function isPublic(path: string) {
  return path === "/" || AUTH_ROUTES.includes(path) || PUBLIC_PREFIXES.some((p) => path.startsWith(p));
}

/** Refreshes the session cookie and gates routes. Always returns the response `setAll` last built. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(supabaseEnv.url, supabaseEnv.publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // getClaims verifies the JWT signature. getSession would trust a forgeable cookie.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const { pathname } = request.nextUrl;

  const redirect = (to: string, search?: Record<string, string>) => {
    const url = request.nextUrl.clone();
    url.pathname = to;
    url.search = search ? new URLSearchParams(search).toString() : "";
    const res = NextResponse.redirect(url);
    // Carry refreshed cookies and cache headers over, or the user is signed out next request.
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    for (const h of ["cache-control", "expires", "pragma"]) {
      const v = response.headers.get(h);
      if (v) res.headers.set(h, v);
    }
    return res;
  };

  if (!signedIn && !isPublic(pathname)) return redirect("/sign-in", { next: pathname });
  if (signedIn && AUTH_ROUTES.includes(pathname)) return redirect("/overview");
  return response;
}
