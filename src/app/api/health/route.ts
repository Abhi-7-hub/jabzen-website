import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { getSystemConfigStatus } from "@/lib/env";

export async function GET() {
  const config = getSystemConfigStatus();
  const session = await getVerifiedSession();

  return NextResponse.json({
    product: "JABZEN AI",
    phase: "Phase 4 Foundation",
    status: "ok",
    connections: {
      supabase: config.supabaseConfigured ? "configured" : "not_configured",
      authenticated: session.authenticated,
      aiProviderConfigured: config.anyAiConfigured,
      aiProviders: config.providers,
      providerMode: config.selectedProviderMode,
    },
  });
}
