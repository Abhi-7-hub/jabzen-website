export type AiProviderId = "ollama" | "gemini" | "openai";

export type AiAvailabilityStatus =
  | "not_configured"
  | "available"
  | "degraded"
  | "quota_exceeded"
  | "unreachable";

export interface AiAvailabilityReport {
  status: AiAvailabilityStatus;
  provider?: AiProviderId;
  model?: string;
  checkedAt: number;
  detail?: string;
}

export interface AiMessageInput {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AiCompletionRequest {
  messages: AiMessageInput[];
  scope: "personal" | "professional";
  language: "auto" | "en" | "hi" | "hinglish";
  maxTokens?: number;
  temperature?: number;
}

export interface AiUsageMetrics {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export type AiOrchestrationResult =
  | {
      ok: true;
      provider: AiProviderId;
      model: string;
      reply: string;
      finishReason?: string;
      truncated?: boolean;
      usage?: AiUsageMetrics;
    }
  | {
      ok: false;
      status: 400 | 401 | 422 | 429 | 502 | 503 | 504;
      code:
        | "unauthorized"
        | "invalid_request"
        | "rate_limited"
        | "configuration_required"
        | "provider_unavailable"
        | "content_blocked"
        | "provider_timeout"
        | "provider_error";
      message: string;
      retryable?: boolean;
    };

export interface AiStreamCallbacks {
  onDelta: (textChunk: string) => void;
}

export interface AiProviderAdapter {
  id: AiProviderId;
  isConfigured: () => boolean;
  complete: (
    req: AiCompletionRequest,
    timeoutMs: number,
    signal?: AbortSignal,
  ) => Promise<AiOrchestrationResult>;
  streamComplete?: (
    req: AiCompletionRequest,
    timeoutMs: number,
    callbacks: AiStreamCallbacks,
    signal?: AbortSignal,
  ) => Promise<AiOrchestrationResult>;
  checkAvailability?: (timeoutMs?: number) => Promise<AiAvailabilityReport>;
}
