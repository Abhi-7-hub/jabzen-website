import { NextResponse } from "next/server";
import { safeRedirectPath } from "@/lib/security/redirect";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const safeNext = safeRedirectPath(searchParams.get("next"));

  let redirectTarget = `${origin}${safeNext}`;
  if (code) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        const errUrl = new URL(redirectTarget);
        errUrl.searchParams.set("authError", "callback_failed");
        redirectTarget = errUrl.toString();
      }
    }
  }

  return NextResponse.redirect(redirectTarget);
}
