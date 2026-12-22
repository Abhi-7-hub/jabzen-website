import { historyPage } from "@/lib/android/history";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getServerEnv } from "@/lib/env";
import {
  requireAuthenticatedContext,
  requireWorkspaceMembership,
} from "@/lib/auth/guards";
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
  conversations: ["GET"],
  messages: ["GET"],
  "auth/config": ["GET"],
  "auth/google": ["POST"],
  "auth/exchange": ["POST"],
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
async function login(body: unknown, path: string) {
  const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: key } =
    getServerEnv();
  if (!url || !key) return fail(503);
  if (path === "auth/config") {
    // Only public Supabase client credentials may reach the app.
    const origin = new URL(url);
    if (origin.protocol !== "https:" || origin.href !== origin.origin + "/")
      return fail(503);
    if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
      const parts = key.split(".");
      if (parts.length !== 3) return fail(503);
      const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString());
      if (claims?.role !== "anon") return fail(503);
    }
    return json({ origin: origin.origin, publishable_key: key });
  }
  if (path === "auth/google") {
    const { code_challenge } = z.object({
      code_challenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    }).strict().parse(body);
    if (Buffer.from(code_challenge, "base64url").toString("base64url") !== code_challenge)
      return fail(400);
    const authorize = new URL("/auth/v1/authorize", url);
    if (authorize.protocol !== "https:" && authorize.hostname !== "127.0.0.1") return fail(503);
    // A generated OAuth URL is not evidence that the provider is enabled.
    // Check the public Auth settings before opening a browser on the device.
    const settingsResponse = await fetch(new URL("/auth/v1/settings", url), {
      headers: { apikey: key },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!settingsResponse.ok)
      return fail(settingsResponse.status === 429 ? 429 : 503);
    const settings = z.object({
      external: z.object({ google: z.boolean() }),
    }).safeParse(await settingsResponse.json());
    if (!settings.success) return fail(503);
    if (!settings.data.external.google)
      return fail(503, "Google sign-in is not enabled. Your local data is unchanged.", "GOOGLE_PROVIDER_DISABLED");
    authorize.search = new URLSearchParams({
      provider: "google",
      redirect_to: "https://jabzen.com/android/auth/callback",
      code_challenge,
      code_challenge_method: "s256",
    }).toString();
    return json({ authorization_url: authorize.href });
  }
  const db = createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
  // A verified Android App Link carries only the one-time code. The verifier
  // stays on the originating device until this exchange.
  if (path === "auth/exchange") {
    const { code, code_verifier } = z
      .object({
        code: z.string().uuid(),
        code_verifier: z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/),
      })
      .strict()
      .parse(body);
    const bucket = createHash("sha256").update(code).digest("hex");
    if (!checkRateLimit("android-auth:" + bucket, 5).allowed) return fail(429);
    const response = await fetch(
      new URL("/auth/v1/token?grant_type=pkce", url),
      {
        method: "POST",
        headers: { apikey: key, "Content-Type": "application/json" },
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ auth_code: code, code_verifier }),
      },
    );
    if (!response.ok)
      return fail(
        response.status === 429 ? 429 : response.status >= 500 ? 503 : 401,
      );
    const tokens = z
      .object({
        access_token: z.string().min(1),
        refresh_token: z.string().min(1),
      })
      .safeParse(await response.json());
    if (!tokens.success) return fail(503);
    const { data, error } = await db.auth.setSession(tokens.data);
    if (
      error ||
      !data.session ||
      !data.user ||
      data.user.is_anonymous ||
      data.user.role !== "authenticated"
    )
      return fail(401);
    return sessionResponse(db, data.session, data.user);
  }
  const credentials =
    path === "auth/refresh"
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
  if (error || !data.session || !data.user || data.user.is_anonymous || data.user.role !== "authenticated")
    return fail(
      error?.status === 429
        ? 429
        : error?.status && error.status >= 500
          ? 503
          : 401,
      "Authentication failed.",
    );
  return sessionResponse(db, data.session, data.user);
}
async function sessionResponse(
  db: SupabaseClient,
  session: import("@supabase/supabase-js").Session,
  user: import("@supabase/supabase-js").User,
) {
  const ws = await personal(db, user.id);
  if (!ws) return fail(403);
  return json({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_in_seconds: session.expires_in,
    user_id: user.id,
    display_name:
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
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
        ...(process.env.VERCEL_GIT_COMMIT_SHA?.match(/^[0-9a-f]{40}$/)
          ? { commit: process.env.VERCEL_GIT_COMMIT_SHA }
          : {}),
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
      return login(body, path).catch((e) =>
        fail(e instanceof z.ZodError ? 400 : 503),
      );
    if (!req.headers.has("authorization")) return fail(401);
    const auth = await requireAuthenticatedContext(req);
    if (!auth.ok) return fail(auth.response.status);
    const db = auth.supabase,
      user = auth.user.id;
    if (!checkRateLimit("android:" + user, 180).allowed) return fail(429);
    const expectedUser = req.headers.get("X-Account-Id");
    if (expectedUser !== null && expectedUser !== user) return fail(403);
    const selected = req.headers.get("X-Workspace-Id");
    const ws =
      selected === null
        ? await personal(db, user)
        : z.string().uuid().parse(selected);
    if (selected !== null && ws) {
      const membership = await requireWorkspaceMembership(
        db,
        user,
        ws,
        req.method === "GET"
          ? undefined
          : ["owner", "admin", "manager", "member"],
      );
      if (!membership.ok) return fail(membership.response.status);
    }
    if (!ws) return fail(403);
    if (path === "session") return json({ user_id: user, workspace_id: ws });
    const scope = { db, user, ws };
    if (path === "conversations" || path === "messages")
      return await historyPage(req, path, scope);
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
