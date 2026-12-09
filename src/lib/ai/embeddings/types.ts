import { createHash } from "node:crypto";

export const EMBEDDING_TARGET_DIMENSION = 768;

export type EmbeddingProviderId = "gemini" | "ollama" | "lexical_only";
export type EmbeddingTaskType = "document" | "query";
export type EmbeddingIndexStatus = "pending" | "indexed" | "failed" | "lexical_only";

export interface EmbeddingSuccess {
  ok: true;
  provider: Exclude<EmbeddingProviderId, "lexical_only">;
  model: string;
  dimension: number;
  vector: number[];
  vectorLiteral: string;
  normalized: boolean;
}

export interface EmbeddingFailure {
  ok: false;
  status: "failed" | "lexical_only";
  provider: EmbeddingProviderId;
  model: string | null;
  code: "unconfigured" | "rate_limited" | "quota_exhausted" | "dimension_mismatch" | "provider_error";
  message: string;
}

export type EmbeddingResult = EmbeddingSuccess | EmbeddingFailure;

export interface EmbeddingAdapter {
  id: Exclude<EmbeddingProviderId, "lexical_only">;
  modelName(): string;
  isConfigured(): boolean;
  embed(text: string, taskType: EmbeddingTaskType): Promise<EmbeddingResult>;
}

/**
 * L2-normalizes a vector so truncated Matryoshka vectors (e.g. 768 dims from gemini-embedding-001)
 * yield exact cosine similarity in pgvector (<=>).
 */
export function l2Normalize(values: number[]): { vector: number[]; normalized: boolean } {
  let sumSq = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (!Number.isFinite(v)) {
      throw new Error("Embedding vector contains non-finite numbers.");
    }
    sumSq += v * v;
  }
  const norm = Math.sqrt(sumSq);
  if (norm === 0) {
    return { vector: values.slice(), normalized: false };
  }
  if (Math.abs(norm - 1) < 1e-4) {
    return { vector: values.slice(), normalized: true };
  }
  return {
    vector: values.map((v) => Number((v / norm).toFixed(7))),
    normalized: true,
  };
}

export function formatVectorLiteral(values: number[]): string {
  if (values.length !== EMBEDDING_TARGET_DIMENSION) {
    throw new Error(
      `Expected ${EMBEDDING_TARGET_DIMENSION}-dimension vector, received ${values.length}.`
    );
  }
  return `[${values.map((v) => (Number.isFinite(v) ? v : 0)).join(",")}]`;
}

export function computeMemoryContentHash(title: string, content: string): string {
  const normalized = `${title.trim().replace(/\s+/g, " ")}\n${content.trim().replace(/\s+/g, " ")}`;
  return createHash("sha256").update(normalized).digest("hex");
}
