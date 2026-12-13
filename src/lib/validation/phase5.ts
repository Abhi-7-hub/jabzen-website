import { inspectSensitiveMemoryContent } from "@/lib/ai/embeddings/credential-guard";
import { z } from "zod";
import { UuidSchema } from "@/lib/validation/phase4";

export const LanguageModeSchema = z.enum(["auto", "en", "hi", "hinglish"]);

const safeText = (s: string) => inspectSensitiveMemoryContent(s).safe;
const warning = "Remove sensitive credentials before submitting.";

export const CreateConversationSchema = z.object({
  workspaceId: UuidSchema,
  title: z.string().trim().min(1).max(120).refine(safeText, warning).optional(),
  languageMode: LanguageModeSchema.optional().default("auto"),
});

export const UpdateConversationSchema = z.object({
  workspaceId: UuidSchema,
  title: z
    .string()
    .trim()
    .min(1, "Title cannot be empty.")
    .max(120, "Title max 120 chars."),
  languageMode: LanguageModeSchema.optional(),
});

export const ChatKey = z
  .string()
  .trim()
  .min(4)
  .max(80)
  .regex(/^[A-Za-z0-9_-]+$/, "Invalid clientRequestId format.");

export const StreamChatSchema = z.object({
  workspaceId: UuidSchema,
  conversationId: UuidSchema.optional(),
  message: z
    .string()
    .trim()
    .min(1, "Message is required.")
    .max(4000, "Message too long.")
    .refine(safeText, warning),
  language: LanguageModeSchema.optional().default("auto"),
  clientRequestId: ChatKey.optional(),
  notificationSummaries: z
    .array(z.string().max(512).refine(safeText, warning))
    .max(4)
    .nullish(),
  client_message_id: ChatKey.optional(),
  retryAssistantMessageId: UuidSchema.optional(),
});

export function deriveConversationTitle(firstMessage: string): string {
  const cleaned = firstMessage.replace(/\s+/g, " ").trim();
  if (!cleaned) return "New Conversation";
  if (cleaned.length <= 56) return cleaned;
  return `${cleaned.slice(0, 53).trimEnd()}...`;
}
