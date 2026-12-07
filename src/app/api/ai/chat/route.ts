import { NextResponse } from "next/server";

interface ChatRequestBody {
  message?: string;
  scope?: string;
  language?: string;
}

export async function POST(request: Request) {
  let body: ChatRequestBody = {};
  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const prompt = (body.message || "").trim();
  if (!prompt) {
    return NextResponse.json({ error: "Message is required." }, { status: 400 });
  }

  const hasOpenAi = Boolean(process.env.OPENAI_API_KEY);
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);

  if (!hasOpenAi && !hasGemini) {
    return NextResponse.json(
      {
        configured: false,
        phase: "Phase 1 Visual Milestone",
        message:
          "No server-side AI provider key is configured yet. JABZEN does not simulate fake AI responses. Add OPENAI_API_KEY or GEMINI_API_KEY in .env.local (Phase 5) to enable live reasoning.",
      },
      { status: 503 }
    );
  }

  // Phase 5 will wire full provider-independent streaming + memory engine here
  return NextResponse.json(
    {
      configured: true,
      phase: "Phase 5 Pending",
      message:
        "Server provider key detected, and the full Reasoning & Memory Engine routes will be wired in Phase 5.",
    },
    { status: 501 }
  );
}
