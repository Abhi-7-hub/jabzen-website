import { NextResponse } from "next/server";
import { z } from "zod";
import { runAiCompletion } from "@/lib/ai/orchestrator";
import { getVerifiedSession } from "@/lib/auth/session";

const ChatBodySchema = z.object({
  message: z.string().trim().min(1, "Message is required.").max(4000, "Message too long."),
  scope: z.enum(["personal", "professional"]).optional().default("personal"),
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

  const session = await getVerifiedSession();
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientKey = session.userId || forwarded || "local-anonymous";

  const result = await runAiCompletion(
    {
      scope: parsed.data.scope,
      language: parsed.data.language,
      messages: [
        ...parsed.data.history,
        { role: "user", content: parsed.data.message },
      ],
    },
    clientKey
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
    usage: result.usage,
  });
}
