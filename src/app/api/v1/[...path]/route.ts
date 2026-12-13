import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getServerEnv } from "@/lib/env";
import { requireAuthenticatedContext } from "@/lib/auth/guards";
import { checkRateLimit } from "@/lib/ai/rate-limit";
import { recordExperienceEvent } from "@/lib/evolution/experience";
import { ReportedAction } from "@/lib/capabilities/device-actions";
import { chat } from "@/lib/android/chat";
import { fail, json } from "@/lib/android/http";
import { sync } from "@/lib/android/sync";
import { createHash } from "node:crypto";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const methods: Record<string, string[]> = {
  health: ["GET"],
  session: ["GET"],
  "auth/login": ["POST"],
  "auth/refresh": ["POST"],
  "intelligence/chat": ["POST"],
  "memory/semantic": ["GET", "POST"],
  "dna/profile": ["GET", "PUT"],
  "workspace/sync": ["GET"],
  "workspace/items": ["POST"],
  "actions/verify": ["POST"],
  "learning/feedback": ["POST"],
};
async function personal(db: SupabaseClient, user: string) {
  const { data, error } = await db
    .from("workspaces")
    .select("id,workspace_memberships!inner(user_id)")
    .eq("owner_id", user)
    .eq("type", "personal")
    .eq("slug", "personal")
    .eq("workspace_memberships.user_id", user)
    .maybeSingle();
  if (error) throw new Error("Workspace unavailable");
  return data?.id as string | undefined;
}
async function login(body: unknown, refresh: boolean) {
  const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: key } =
    getServerEnv();
  if (!url || !key) return fail(503);
  const db = createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
  const credentials = refresh
    ? z.object({ refresh_token: z.string().min(1).max(4096) }).parse(body)
    : z
        .object({
          email: z.string().trim().email().max(254),
          password: z.string().min(1).max(1024),
        })
        .parse(body);
  const bucket = createHash("sha256")
    .update(
      "email" in credentials
        ? credentials.email.toLowerCase()
        : credentials.refresh_token,
    )
    .digest("hex");
  if (!checkRateLimit("android-auth:" + bucket, 8).allowed) return fail(429);
  const { data, error } =
    "email" in credentials
      ? await db.auth.signInWithPassword(credentials)
      : await db.auth.refreshSession(credentials);
  if (error || !data.session || !data.user || data.user.is_anonymous)
    return fail(
      error?.status === 429
        ? 429
        : error?.status && error.status >= 500
          ? 503
          : 401,
      "Authentication failed.",
    );
  const ws = await personal(db, data.user.id);
  if (!ws) return fail(403);
  return json({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    expires_in_seconds: data.session.expires_in,
    user_id: data.user.id,
    display_name:
      typeof data.user.user_metadata.full_name === "string"
        ? data.user.user_metadata.full_name
        : "",
    workspace_id: ws,
  });
}
async function handle(
  req: Request,
  ctx: { params: Promise<{ path: string[] }> },
) {
  try {
    const path = (await ctx.params).path.join("/");
    if (!Object.hasOwn(methods, path)) return fail(404);
    if (!methods[path].includes(req.method)) return fail(405);
    if (path === "health")
      return json({
        status: "ok",
        service: "jabzen-core",
        version: "1.1.0",
        streaming_supported: true,
      });
    let body: unknown;
    if (req.method !== "GET") {
      if (!req.headers.get("content-type")?.startsWith("application/json"))
        return fail(400);
      const reader = req.body?.getReader();
      if (!reader) return fail(400);
      let length = 0;
      const decoder = new TextDecoder();
      let text = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.length;
        if (length > 32768) {
          await reader.cancel();
          return fail(413);
        }
        text += decoder.decode(value, { stream: true });
      }
      body = JSON.parse(text + decoder.decode());
    }
    if (path.startsWith("auth/"))
      return login(body, path === "auth/refresh").catch((e) =>
        fail(e instanceof z.ZodError ? 400 : 503),
      );
    if (!req.headers.has("authorization")) return fail(401);
    const auth = await requireAuthenticatedContext(req);
    if (!auth.ok) return fail(auth.response.status);
    const db = auth.supabase,
      user = auth.user.id;
    if (!checkRateLimit("android:" + user, 180).allowed) return fail(429);
    const ws = await personal(db, user);
    if (!ws) return fail(403);
    if (path === "session") return json({ user_id: user, workspace_id: ws });
    const scope = { db, user, ws };
    if (path === "intelligence/chat") return await chat(req, body, scope);
    if (path === "actions/verify") {
      const a = z
        .object({
          action_id: z.string().regex(/^[\w-]{1,100}$/),
          action_type: ReportedAction,
          status: z.enum([
            "VERIFIED",
            "DENIED",
            "FAILED",
            "REQUIRES_PERMISSION",
          ]),
          executed_at: z.number().int().nonnegative().safe(),
          verification_message: z.string().max(2048),
        })
        .parse(body);
      const hash = createHash("sha256")
        .update(
          JSON.stringify([
            user,
            ws,
            a.action_id,
            a.action_type,
            a.status,
            a.executed_at,
          ]),
        )
        .digest("hex");
      const id = [
        hash.slice(0, 8),
        hash.slice(8, 12),
        "5" + hash.slice(13, 16),
        "b" + hash.slice(17, 20),
        hash.slice(20, 32),
      ].join("-");
      const { error } = await db.from("audit_logs").insert({
        id,
        user_id: user,
        workspace_id: ws,
        action: "android.action_reported",
        resource_type: "device_action",
        metadata: {
          action_id: a.action_id,
          type: a.action_type,
          reported_status: a.status,
          executed_at: a.executed_at,
        },
      });
      if (error && error.code !== "23505") return fail(503);
      return new Response(null, { status: 204 });
    }
    if (path === "learning/feedback") {
      const f = z
        .object({
          message_id: z.string().uuid(),
          positive: z.boolean(),
          note: z.string().max(500).default(""),
        })
        .parse(body);
      const { data, error } = await db
        .from("conversation_messages")
        .select("conversation_id")
        .eq("workspace_id", ws)
        .eq("user_id", user)
        .eq("role", "assistant")
        .eq("id", f.message_id)
        .maybeSingle();
      if (error) return fail(503);
      if (!data) return fail(404);
      const event = await recordExperienceEvent({
        supabase: db,
        userId: user,
        workspaceId: ws,
        conversationId: data.conversation_id,
        messageId: f.message_id,
        eventType: f.positive ? "helpful" : "unhelpful",
        signalSummary:
          f.note.trim() ||
          (f.positive ? "Helpful response" : "Unhelpful response"),
      });
      return event.ok
        ? new Response(null, { status: 204 })
        : fail(event.status);
    }
    return await sync(req, path, body, scope);
  } catch (e) {
    return fail(
      e instanceof z.ZodError || e instanceof SyntaxError ? 400 : 503,
    );
  }
}
export {
  handle as GET,
  handle as POST,
  handle as PUT,
  handle as DELETE,
  handle as PATCH,
};
