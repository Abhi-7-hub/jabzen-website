import { NextResponse } from "next/server";
import { getEmbeddingConfigStatus } from "@/lib/ai/embeddings";
import { getActiveAiAvailability } from "@/lib/ai/orchestrator";
import { verifyConstitutionIntegrity } from "@/lib/dna/constitution";
import { getVerifiedSession } from "@/lib/auth/session";
import { getSystemConfigStatus } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const config = getSystemConfigStatus();
  const [session, aiAvailability] = await Promise.all([
    getVerifiedSession(),
    getActiveAiAvailability(),
  ]);

  let databaseSchemaReady: boolean | null = null;
  if (config.supabaseConfigured) {
    try {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        const { error } = await supabase.from("workspaces").select("id", { head: true }).limit(1);
        databaseSchemaReady = !error || !["PGRST205", "42P01"].includes(error.code ?? "");
      }
    } catch {
      databaseSchemaReady = false;
    }
  }

  return NextResponse.json({
    product: "JABZEN AI",
    phase: "Phase 7 Digital DNA",
    status: "ok",
    connections: {
      supabase: config.supabaseConfigured ? "configured" : "not_configured",
      databaseSchemaReady,
      authenticated: session.authenticated,
      aiProviderConfigured: config.anyAiConfigured,
      aiProviderStatus: aiAvailability.status,
      aiActiveProvider: aiAvailability.provider ?? null,
      aiModel: aiAvailability.model ?? null,
      aiAvailabilityDetail: aiAvailability.detail ?? null,
      aiProviders: config.providers,
      providerMode: config.selectedProviderMode,
      embedding: getEmbeddingConfigStatus(),
      constitution: verifyConstitutionIntegrity(),
    },
  });
}
