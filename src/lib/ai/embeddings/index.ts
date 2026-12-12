import { inspectSensitiveMemoryContent } from "@/lib/ai/embeddings/credential-guard";
import { GeminiEmbeddingAdapter } from "@/lib/ai/embeddings/gemini";
import { OllamaEmbeddingAdapter } from "@/lib/ai/embeddings/ollama";
import {
  EMBEDDING_TARGET_DIMENSION,
  type EmbeddingAdapter,
  type EmbeddingResult,
  type EmbeddingTaskType,
} from "@/lib/ai/embeddings/types";
import { checkRateLimit } from "@/lib/ai/rate-limit";
import { getServerEnv } from "@/lib/env";

const geminiEmbedder = new GeminiEmbeddingAdapter();
const ollamaEmbedder = new OllamaEmbeddingAdapter();

function selectAdapter(): EmbeddingAdapter | null {
  const mode = getServerEnv().EMBEDDING_PROVIDER;
  if (mode === "none") return null;
  if (mode === "ollama") return ollamaEmbedder.isConfigured() ? ollamaEmbedder : null;
  if (mode === "gemini") return geminiEmbedder.isConfigured() ? geminiEmbedder : null;

  // Auto mode prioritizes local Ollama when explicitly configured for privacy, else free-tier Gemini
  if (ollamaEmbedder.isConfigured()) return ollamaEmbedder;
  if (geminiEmbedder.isConfigured()) return geminiEmbedder;
  return null;
}

export function getEmbeddingConfigStatus() {
  const env = getServerEnv();
  const adapter = selectAdapter();
  return {
    mode: env.EMBEDDING_PROVIDER,
    configured: Boolean(adapter),
    provider: adapter ? adapter.id : ("lexical_only" as const),
    model: adapter ? adapter.modelName() : null,
    dimension: EMBEDDING_TARGET_DIMENSION,
    providers: {
      ollama: ollamaEmbedder.isConfigured(),
      gemini: geminiEmbedder.isConfigured(),
    },
  };
}

export async function generateEmbedding(input: {
  text: string;
  taskType: EmbeddingTaskType;
  rateLimitKey: string;
}): Promise<EmbeddingResult> {
  const cleaned = input.text.trim();
  if (!inspectSensitiveMemoryContent(cleaned).safe) {
    return {
      ok: false,
      status: "failed",
      provider: "lexical_only",
      model: null,
      code: "provider_error",
      message: "Sensitive content cannot be embedded.",
    };
  }
  if (!cleaned) {
    return {
      ok: false,
      status: "lexical_only",
      provider: "lexical_only",
      model: null,
      code: "unconfigured",
      message: "Empty text cannot be embedded.",
    };
  }

  const adapter = selectAdapter();
  if (!adapter) {
    return {
      ok: false,
      status: "lexical_only",
      provider: "lexical_only",
      model: null,
      code: "unconfigured",
      message: "No embedding provider configured; using lexical PostgreSQL retrieval.",
    };
  }

  const env = getServerEnv();
  const rl = checkRateLimit(
    `embed:${input.rateLimitKey}`,
    env.EMBEDDING_RATE_LIMIT_PER_MINUTE,
    60_000
  );
  if (!rl.allowed) {
    return {
      ok: false,
      status: "failed",
      provider: adapter.id,
      model: adapter.modelName(),
      code: "rate_limited",
      message: `Embedding rate limit reached. Try re-indexing in ${rl.retryAfterSeconds}s.`,
    };
  }

  return adapter.embed(cleaned, input.taskType);
}

export {
  computeMemoryContentHash,
  EMBEDDING_TARGET_DIMENSION,
  type EmbeddingIndexStatus,
  type EmbeddingResult,
} from "@/lib/ai/embeddings/types";
