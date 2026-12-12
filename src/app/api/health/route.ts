import { NextResponse } from "next/server";
import { getEmbeddingConfigStatus } from "@/lib/ai/embeddings";
import { getActiveAiAvailability } from "@/lib/ai/orchestrator";
import { verifyConstitutionIntegrity } from "@/lib/dna/constitution";

import { getSystemConfigStatus } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const config = getSystemConfigStatus();
  const availability = getActiveAiAvailability();
  let authenticated = false;

  let databaseSchemaReady: boolean | null = null;
  if (config.supabaseConfigured) {
    try {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        const [identity, schema] = await Promise.all([
          supabase.auth.getUser(),
          supabase.from("workspaces").select("id").limit(0),
        ]);
        authenticated = Boolean(identity.data.user && !identity.error);
        // Anonymous table access is deliberately denied by migration 0004.
        databaseSchemaReady = !schema.error || (!authenticated && schema.error.code === "42501");
      }
    } catch {
      databaseSchemaReady = false;
    }
  }

  const aiAvailability = await availability;
  return NextResponse.json({
    product: "JABZEN AI",
    phase: "Phase 7 Digital DNA",
    status: databaseSchemaReady === false ? "degraded" : "ok",
    connections: {
      supabase: config.supabaseConfigured ? "configured" : "not_configured",
      databaseSchemaReady,
      authenticated,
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
  }, { headers: { "Cache-Control": "private, no-store" } });
}
