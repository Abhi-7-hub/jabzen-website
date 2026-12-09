import { getServerEnv } from "@/lib/env";
import {
  EMBEDDING_TARGET_DIMENSION,
  formatVectorLiteral,
  l2Normalize,
  type EmbeddingAdapter,
  type EmbeddingResult,
} from "@/lib/ai/embeddings/types";

export class OllamaEmbeddingAdapter implements EmbeddingAdapter {
  id = "ollama" as const;

  modelName(): string {
    return getServerEnv().OLLAMA_EMBEDDING_MODEL || "";
  }

  isConfigured(): boolean {
    const env = getServerEnv();
    return Boolean(env.OLLAMA_BASE_URL && env.OLLAMA_EMBEDDING_MODEL);
  }

  async embed(text: string): Promise<EmbeddingResult> {
    const env = getServerEnv();
    const model = this.modelName();
    if (!env.OLLAMA_BASE_URL || !model) {
      return {
        ok: false,
        status: "lexical_only",
        provider: "ollama",
        model: null,
        code: "unconfigured",
        message: "OLLAMA_BASE_URL or OLLAMA_EMBEDDING_MODEL is not configured.",
      };
    }

    const base = env.OLLAMA_BASE_URL.replace(/\/$/, "");
    try {
      const res = await fetch(`${base}/api/embed`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, input: text.slice(0, 8000) }),
        signal: AbortSignal.timeout(Math.min(env.AI_TIMEOUT_MS, 15000)),
      });

      if (!res.ok) {
        return {
          ok: false,
          status: "failed",
          provider: "ollama",
          model,
          code: "provider_error",
          message: `Ollama embedding HTTP ${res.status}.`,
        };
      }

      const data = (await res.json()) as {
        embeddings?: number[][];
        embedding?: number[];
      };
      const rawValues = data.embeddings?.[0] ?? data.embedding;
      if (!Array.isArray(rawValues) || rawValues.length !== EMBEDDING_TARGET_DIMENSION) {
        return {
          ok: false,
          status: "failed",
          provider: "ollama",
          model,
          code: "dimension_mismatch",
          message: `Local model ${model} returned ${
            Array.isArray(rawValues) ? rawValues.length : 0
          } dims; JABZEN pgvector schema requires ${EMBEDDING_TARGET_DIMENSION}.`,
        };
      }

      const { vector, normalized } = l2Normalize(rawValues);
      return {
        ok: true,
        provider: "ollama",
        model,
        dimension: vector.length,
        vector,
        vectorLiteral: formatVectorLiteral(vector),
        normalized,
      };
    } catch (err) {
      return {
        ok: false,
        status: "failed",
        provider: "ollama",
        model,
        code: "provider_error",
        message: err instanceof Error ? err.message.slice(0, 180) : "Ollama embedding error.",
      };
    }
  }
}
