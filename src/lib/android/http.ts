import type { SupabaseClient } from "@supabase/supabase-js";
export type Scope = { db: SupabaseClient; user: string; ws: string };
export function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export function fail(
  status: number,
  message = "Request could not be processed.",
  code?: string,
) {
  const codes: Record<number, string> = {
    400: "VALIDATION_ERROR",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    405: "METHOD_NOT_ALLOWED",
    409: "CONFLICT",
    413: "PAYLOAD_TOO_LARGE",
    429: "RATE_LIMITED",
    503: "UNAVAILABLE",
  };
  return json(
    {
      code: code ?? codes[status] ?? "INTERNAL_ERROR",
      message,
      request_id: crypto.randomUUID(),
    },
    status,
  );
}
