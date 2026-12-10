import { getEmbeddingConfigStatus } from "@/lib/ai/embeddings";
import type { AiAvailabilityReport } from "@/lib/ai/types";
import { getSystemConfigStatus } from "@/lib/env";
import { DIGITAL_TWIN_INTEGRATIONS } from "@/lib/integrations/registry";

export type CapabilityStatus =
  | "available"
  | "available_with_auth"
  | "not_configured"
  | "degraded"
  | "temporarily_unavailable"
  | "planned"
  | "unsupported";

export type CapabilityRiskLevel = "low" | "medium" | "high" | "critical";

export interface CapabilityDescriptor {
  id: string;
  name: string;
  category: "core_ai" | "memory" | "evolution" | "voice" | "integration" | "execution";
  status: CapabilityStatus;
  riskLevel: CapabilityRiskLevel;
  requiredPermissions: string[];
  providerDependencies: string[];
  configRequirements: string[];
  verificationRequirements: string;
  platformPolicyNote?: string;
}

export function buildLiveCapabilityRegistry(
  aiAvailability?: AiAvailabilityReport | null
): CapabilityDescriptor[] {
  const sys = getSystemConfigStatus();
  const emb = getEmbeddingConfigStatus();

  const chatStatus: CapabilityStatus = !sys.anyAiConfigured
    ? "not_configured"
    : aiAvailability?.status === "quota_exceeded"
      ? "temporarily_unavailable"
      : aiAvailability?.status === "degraded"
        ? "degraded"
        : "available_with_auth";

  const semanticStatus: CapabilityStatus = !sys.supabaseConfigured
    ? "not_configured"
    : emb.configured
      ? "available_with_auth"
      : "degraded";

  const coreCapabilities: CapabilityDescriptor[] = [
    {
      id: "conversation_streaming",
      name: "Contextual SSE Conversation",
      category: "core_ai",
      status: chatStatus,
      riskLevel: "low",
      requiredPermissions: ["authenticated_session", "workspace_member"],
      providerDependencies: ["gemini | ollama | openai"],
      configRequirements: ["AI_PROVIDER", "GEMINI_API_KEY (or OLLAMA/OPENAI)", "Supabase auth"],
      verificationRequirements: "SSE done/interrupted persistence verified in conversation_messages.",
    },
    {
      id: "semantic_memory",
      name: "Semantic & Hybrid Workspace Memory",
      category: "memory",
      status: semanticStatus,
      riskLevel: "low",
      requiredPermissions: ["authenticated_session", "workspace_member", "user_consent"],
      providerDependencies: ["supabase_pgvector", emb.provider],
      configRequirements: ["Supabase 0007 schema", "GEMINI_API_KEY (or local Ollama)"],
      verificationRequirements: "Caller-RLS search_memories_hybrid + credential guard verification.",
    },
    {
      id: "experience_and_evolution",
      name: "Experience Feedback & Controlled Evolution (Levels 0-2)",
      category: "evolution",
      status: sys.supabaseConfigured ? "available_with_auth" : "not_configured",
      riskLevel: "low",
      requiredPermissions: ["authenticated_session", "workspace_member", "explicit_user_approval"],
      providerDependencies: ["supabase_postgres"],
      configRequirements: ["Supabase 0008 schema"],
      verificationRequirements: "Constitution integrity check + policy patch validation + rollback support.",
    },
    {
      id: "voice_consent_input",
      name: "Consent-Gated Browser Voice Input",
      category: "voice",
      status: "available_with_auth",
      riskLevel: "low",
      requiredPermissions: ["browser_microphone_consent", "consent_record"],
      providerDependencies: ["browser_web_speech_api"],
      configRequirements: ["Explicit user consent modal approval"],
      verificationRequirements: "Browser SpeechRecognition support varies by browser.",
    },
    {
      id: "autonomous_external_execution",
      name: "Background Autonomous External Execution",
      category: "execution",
      status: "planned",
      riskLevel: "critical",
      requiredPermissions: ["oauth_token", "human_approval_gate", "autonomy_level_3_to_5"],
      providerDependencies: ["Phase 13-15 integration bridges"],
      configRequirements: ["OAuth consent, rate limits, idempotency keys"],
      verificationRequirements: "Explicit post-action verification required before claiming success.",
    },
  ];

  const externalCapabilities: CapabilityDescriptor[] = DIGITAL_TWIN_INTEGRATIONS.map((mod) => ({
    id: `integration_${mod.id}`,
    name: mod.name,
    category: "integration",
    status: "planned",
    riskLevel: mod.minimumAutonomyForWrite >= 4 ? "high" : "medium",
    requiredPermissions: mod.requiresExplicitConsent
      ? ["explicit_oauth_consent", `autonomy_level_${mod.minimumAutonomyForWrite}`]
      : ["workspace_member"],
    providerDependencies: [`${mod.name} Official API (${mod.targetPhase})`],
    configRequirements: ["Official OAuth client & scoped API credentials (not connected yet)"],
    verificationRequirements: "Official API response verification + audit log entry.",
    platformPolicyNote:
      mod.domain === "social_media"
        ? "Official API only; no scraping, automation abuse, or CAPTCHA bypass permitted."
        : undefined,
  }));

  return [...coreCapabilities, ...externalCapabilities];
}

const EXTERNAL_ACTION_MATCHERS: Array<{ id: string; label: string; regex: RegExp }> = [
  {
    id: "integration_gmail",
    label: "Gmail / email sending or inbox access",
    regex:
      /\b(?:send|deliver|check|read|open|reply\s+in|forward)\s+(?:an?\s+|my\s+|the\s+)?(?:e?-?mails?|inbox|gmail)\b|\b(?:save|create)\s+(?:a\s+)?draft\s+(?:in|inside|to)\s+gmail\b|\bgmail\b/i,
  },
  {
    id: "integration_instagram",
    label: "Instagram publishing or insights",
    regex: /\b(?:post|publish|upload|schedule|check\s+metrics)\s+.*\binstagram\b|\binstagram\b.*\b(?:post|publish|dm)\b/i,
  },
  {
    id: "integration_whatsapp",
    label: "WhatsApp messaging",
    regex: /\b(?:send|message|reply)\s+.*\bwhatsapp\b|\bwhatsapp\b.*\b(?:send|message)\b/i,
  },
  {
    id: "integration_google_calendar",
    label: "Google Calendar scheduling",
    regex: /\b(?:add|create|schedule|check)\s+.*\b(?:calendar|meeting|event)\b|\bgoogle\s+calendar\b/i,
  },
  {
    id: "integration_google_sheets",
    label: "Google Sheets editing",
    regex: /\b(?:update|create|edit|read)\s+.*\b(?:spreadsheet|google\s+sheet|sheet)\b/i,
  },
  {
    id: "integration_google_drive",
    label: "Google Drive file management",
    regex: /\bgoogle\s+drive\b/i,
  },
  {
    id: "integration_mobile_phone",
    label: "Phone calls or device automation",
    regex: /\b(?:make\s+a\s+call|call\s+\+?\d|dial|phone\s+call)\b/i,
  },
];

export function detectRequestedUnavailableCapability(message: string): {
  requested: boolean;
  label: string | null;
  status: CapabilityStatus | null;
} {
  for (const matcher of EXTERNAL_ACTION_MATCHERS) {
    if (matcher.regex.test(message)) {
      return { requested: true, label: matcher.label, status: "planned" };
    }
  }
  return { requested: false, label: null, status: null };
}
