import { inspectSensitiveMemoryContent } from "@/lib/ai/embeddings/credential-guard";
import { NextResponse } from "next/server";
import { z } from "zod";
import { runAiCompletion } from "@/lib/ai/orchestrator";
import { getVerifiedSession } from "@/lib/auth/session";
import { WorkspaceScopeSchema } from "@/lib/validation/phase4";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ChatBodySchema = z.object({
  message: z.string().trim().min(1, "Message is required.").max(4000, "Message too long."),
  scope: WorkspaceScopeSchema.optional().default("personal"),
  language: z.enum(["auto", "en", "hi", "hinglish"]).optional().default("auto"),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4000),
      })
    )
    .max(12)
    .optional()
    .default([]),
});

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = ChatBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid request." },
      { status: 400 }
    );
  }

  if (
    [parsed.data.message, ...parsed.data.history.map((m) => m.content)].some(
      (s) => !inspectSensitiveMemoryContent(s).safe,
    )
  ) {
    return NextResponse.json(
      { error: "Remove sensitive credentials before submitting." },
      { status: 400 },
    );
  }
  const session = await getVerifiedSession();

  // Security gate: when Supabase Auth is configured, require a signed-in user so
  // unauthenticated callers cannot drain the owner's server-side AI API quota.
  if (!session.supabaseConfigured && process.env.VERCEL_ENV === "production") {
    return NextResponse.json({ error: "Authentication unavailable." }, { status: 503 });
  }
  if (session.supabaseConfigured && !session.authenticated) {
    return NextResponse.json(
      {
        configured: true,
        code: "unauthorized",
        message: "Sign in under Account & Security to chat with JABZEN AI (protects your API quota).",
      },
      { status: 401 }
    );
  }

  const clientKey = session.userId ? `user:${session.userId}` : "local-anonymous";

  const result = await runAiCompletion(
    {
      scope: parsed.data.scope,
      language: parsed.data.language,
      messages: [
        ...parsed.data.history,
        { role: "user", content: parsed.data.message },
      ],
    },
    clientKey,
    {
      verifiedUser: {
        authenticated: session.authenticated,
        userId: session.userId,
      },
    }
  );

  if (!result.ok) {
    return NextResponse.json(
      {
        configured: result.code !== "configuration_required",
        code: result.code,
        message: result.message,
      },
      { status: result.status }
    );
  }

  return NextResponse.json({
    configured: true,
    provider: result.provider,
    model: result.model,
    reply: result.reply,
    finishReason: result.finishReason,
    truncated: result.truncated ?? false,
    usage: result.usage,
  });
}
