import { safeRedirectPath } from "@/lib/security/redirect";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const target = new URL(origin);
  const next = safeRedirectPath(searchParams.get("next"));
  // Keep the original authority even when normalizing dot segments.
  const destination = new URL(origin + next);
  if (destination.origin === origin && !destination.pathname.startsWith("//")) {
    target.pathname = destination.pathname;
    target.search = destination.search;
    target.hash = destination.hash;
  }
  const codes = searchParams.getAll("code");
  const flows = searchParams.getAll("sb_flow_id");
  let verified = false;
  if (
    codes.length === 1 && codes[0] && codes[0].length <= 1024 &&
    (flows.length === 0 || (flows.length === 1 && /^[a-zA-Z0-9_-]{8,64}$/.test(flows[0]))) &&
    !searchParams.has("error") && !searchParams.has("error_code")
  ) {
    try {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        const { data, error } = await supabase.auth.exchangeCodeForSession(
          codes[0], flows.length ? { flowId: flows[0] } : undefined,
        );
        verified = !error && !!data.session && !!data.user && !data.user.is_anonymous;
      }
    } catch {
      // The callback must not forward provider details or log exchange secrets.
    }
  }
  if (!verified) target.searchParams.set("authError", "callback_failed");
  // A relative redirect retains the exact host that owns the session cookie.
  const response = new Response(null, {
    status: 303,
    headers: { Location: target.pathname + target.search + target.hash },
  });
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
