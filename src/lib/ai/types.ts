export type AiProviderId = "ollama" | "gemini" | "openai";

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
      usage?: AiUsageMetrics;
    }
  | {
      ok: false;
      status: 400 | 429 | 502 | 503 | 504;
      code:
        | "invalid_request"
        | "rate_limited"
        | "configuration_required"
        | "provider_timeout"
        | "provider_error";
      message: string;
    };

export interface AiProviderAdapter {
  id: AiProviderId;
  isConfigured: () => boolean;
  complete: (req: AiCompletionRequest, timeoutMs: number) => Promise<AiOrchestrationResult>;
}
