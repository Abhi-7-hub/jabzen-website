-- JABZEN AI — Phase 5 Migration 0006: Persistent Conversation & Streaming Hardening
-- Non-destructive, idempotent schema update on existing `conversations` and `conversation_messages`.
-- Preserves all Phase 4 tables, RLS isolation, and existing indexes.

-- 1. Extend conversation_messages with streaming status, request deduplication ID, and metadata
ALTER TABLE public.conversation_messages
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'completed'
    CHECK (status IN ('streaming', 'completed', 'interrupted', 'error'));

ALTER TABLE public.conversation_messages
  ADD COLUMN IF NOT EXISTS client_request_id text;

ALTER TABLE public.conversation_messages
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 2. Prevent duplicate user/assistant writes across network retries on the same client_request_id
CREATE UNIQUE INDEX IF NOT EXISTS idx_conv_messages_dedup
  ON public.conversation_messages (conversation_id, user_id, role, client_request_id)
  WHERE client_request_id IS NOT NULL;

-- 3. Performance indexes for workspace conversation list & ordered message history
CREATE INDEX IF NOT EXISTS idx_conversations_ws_user_updated
  ON public.conversations (workspace_id, user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_conv_messages_conv_created
  ON public.conversation_messages (conversation_id, created_at ASC);

-- 4. Keep conversations.updated_at automatically synced whenever messages are added/updated
CREATE OR REPLACE FUNCTION private.bump_conversation_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.conversations
  SET updated_at = now()
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.bump_conversation_updated_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_conv_messages_bump_conversation ON public.conversation_messages;
CREATE TRIGGER trg_conv_messages_bump_conversation
  AFTER INSERT OR UPDATE ON public.conversation_messages
  FOR EACH ROW EXECUTE FUNCTION private.bump_conversation_updated_at();
