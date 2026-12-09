import { z } from "zod";
import { MemoryCategorySchema, UuidSchema } from "@/lib/validation/phase4";

export const MemorySearchSchema = z.object({
  workspaceId: UuidSchema,
  query: z.string().trim().max(500).default(""),
  category: MemoryCategorySchema.optional(),
  limit: z.coerce.number().int().min(1).max(25).default(10),
  minSimilarity: z.coerce.number().min(0.1).max(0.95).default(0.35),
});

export const CreateMemoryProposalSchema = z.object({
  workspaceId: UuidSchema,
  sourceConversationId: UuidSchema.nullable().optional(),
  category: MemoryCategorySchema,
  title: z.string().trim().min(1).max(120),
  content: z.string().trim().min(1).max(2000),
  rationale: z.string().trim().max(300).nullable().optional(),
  importance: z.coerce.number().int().min(1).max(5).default(3),
  confidence: z.coerce.number().min(0).max(1).default(0.75),
});

export const ResolveMemoryProposalSchema = z.object({
  id: UuidSchema,
  workspaceId: UuidSchema,
  action: z.enum(["approve", "reject"]),
  editedTitle: z.string().trim().min(1).max(120).optional(),
  editedContent: z.string().trim().min(1).max(4000).optional(),
  editedCategory: MemoryCategorySchema.optional(),
  importance: z.coerce.number().int().min(1).max(5).optional(),
});

export const ReindexMemoriesSchema = z.object({
  workspaceId: UuidSchema,
  limit: z.coerce.number().int().min(1).max(10).default(5),
});
