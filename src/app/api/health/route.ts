import { NextResponse } from "next/server";

export async function GET() {
  const hasDatabase = Boolean(process.env.DATABASE_URL);
  const hasAiProvider = Boolean(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY);
  const hasAuthSecret = Boolean(process.env.AUTH_SECRET);

  return NextResponse.json({
    product: "JABZEN AI",
    milestone: 1,
    status: "ok",
    connections: {
      database: hasDatabase ? "configured" : "not_configured",
      aiProvider: hasAiProvider ? "configured" : "not_configured",
      auth: hasAuthSecret ? "configured" : "not_configured",
    },
  });
}
