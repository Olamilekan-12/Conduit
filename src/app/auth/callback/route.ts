import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/schemas";
import { createClient } from "@/lib/supabase/server";

/** Landing point for email confirmation links: exchanges the PKCE code for a session. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${safeNext(searchParams.get("next"))}`);
  }
  return NextResponse.redirect(`${origin}/sign-in?error=link`);
}
