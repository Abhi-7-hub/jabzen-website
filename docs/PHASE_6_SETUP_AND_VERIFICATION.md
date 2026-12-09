# JABZEN AI — Phase 6 Setup, Embedding Assessment & Verification Guide

## 1. Proposed Migration `0007_phase6_semantic_memory.sql`

Non-destructive, idempotent migration extending Phase 4 `public.memory_records`:
- **Enum Extension (`memory_category`):** adds `'communication'`, `'workflow'`, `'team'`, `'behavioural'`.
- **New Columns on `public.memory_records`:** `importance` (`1..5`), `embedding_status` (`pending | indexed | failed | lexical_only`), `embedding_provider`, `embedding_model`, `embedding_dimension`, `embedding_error`, `content_hash`, `last_retrieved_at`, `retrieval_count`, `source_conversation_id` (`ON DELETE SET NULL`), and stored `'simple'` `tsvector` (`search_vector`).
- **Indexes:** `HNSW` cosine index (`idx_memory_embedding_hnsw` on `vector(768)`), `GIN` index (`idx_memory_search_vector`), covering FK index (`idx_memory_source_conv`), and workspace status indexes.
- **New Table `public.memory_proposals`:** Stores AI-observed pattern suggestions (`pending | approved | rejected | superseded`) with strict owner+workspace RLS and least-privilege `authenticated` grants.
- **`SECURITY INVOKER` RPCs:** `public.search_memories_hybrid(...)` and `public.mark_memories_retrieved(...)` (with `SET search_path = ''`, revoked from `PUBLIC, anon`).

### Security Impact, Rollback & Free-Tier Storage Estimate
- **Security Impact:** Strictly additive; preserves all existing RLS policies; prevents incompatible embedding model comparisons; runs hybrid retrieval under caller RLS without service-role bypass.
- **Rollback Strategy:** Non-destructive columns can remain dormant or be reverted by dropping `public.search_memories_hybrid`, `public.mark_memories_retrieved`, `public.memory_proposals`, and new indexes/columns (`ALTER TABLE public.memory_records DROP COLUMN IF EXISTS ...`) while keeping all Phase 4/5 rows intact (Postgres enum values remain harmlessly unused on rollback).
- **Estimated Storage (Free Tier 500 MB DB):** A single `768`-dim `float32` vector occupies ~3.1 KB (+ ~1–2 KB HNSW overhead). `1,000` semantic memories consume ~5 MB (~1% of Supabase Free Tier DB limit).

---

## 2. Verified Free-Tier Embedding Evaluation

| Provider | Model | Live Verification | Dimensions | Free Cost & Privacy |
| :--- | :--- | :--- | :--- | :--- |
| **Google Gemini (`v1beta`)** | `gemini-embedding-001` | **Verified Live (`HTTP 200`, `dim=768`, `cosine=0.6933`)** | `768` (L2-normalized) | Free Tier API quota; no paid billing enabled |
| **Legacy Gemini Models** | `text-embedding-004`, `embedding-001` | Tested -> `HTTP 404` on `v1beta` | N/A | Do not use |
| **Local Ollama (Optional)** | e.g. `nomic-embed-text` (768d) | `ollama` CLI not currently installed on this Mac | Must equal `768` | ₹0 offline local privacy when installed (`OLLAMA_BASE_URL` + `OLLAMA_EMBEDDING_MODEL`) |
| **PostgreSQL Full-Text Fallback** | `'simple'` `tsvector` + JS lexical | Active whenever embeddings are disabled/quota-limited | N/A | ₹0 built-in honest lexical fallback |

---

## 3. Environment Variables Added (`.env.example`)

```dotenv
EMBEDDING_PROVIDER="auto"        # auto | gemini | ollama | none
GEMINI_EMBEDDING_MODEL="gemini-embedding-001"
OLLAMA_EMBEDDING_MODEL="nomic-embed-text"
EMBEDDING_RATE_LIMIT_PER_MINUTE="30"
```

---

## 4. Automated Verification Commands

```bash
npm run test:security
npm run test:phase5
npm run test:phase6
npm run typecheck
npm run lint
npm run build
npm run verify:rls
npm run verify:phase6
```
