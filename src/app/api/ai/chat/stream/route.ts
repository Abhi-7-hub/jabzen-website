import { after, NextResponse } from "next/server";
import { assembleAuthorizedContext } from "@/lib/ai/context-builder";
import { handleConversationalMemoryAction } from "@/lib/ai/memory-lifecycle";
import {
  insertConversationMessageSafe,
  updateConversationMessageSafe,
} from "@/lib/ai/message-persistence";
import { runAiStreaming } from "@/lib/ai/orchestrator";
import {
  recordAuditEvent,
  requireAuthenticatedContext,
  requireWorkspaceMembership,
} from "@/lib/auth/guards";
import { deriveConversationTitle, StreamChatSchema } from "@/lib/validation/phase5";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function sseFrame(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = StreamChatSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid streaming request." },
      { status: 400 }
    );
  }

  const { workspaceId, message, language, clientRequestId, retryAssistantMessageId } = parsed.data;
  const membership = await requireWorkspaceMembership(auth.supabase, auth.user.id, workspaceId);
  if (!membership.ok) return membership.response;

  // Resolve or create conversation strictly scoped to owner + workspace
  let resolvedConvId: string;
  let conversationTitle = deriveConversationTitle(message);
  let isNewConversation = false;

  if (parsed.data.conversationId) {
    const { data: existingConv, error: convErr } = await auth.supabase
      .from("conversations")
      .select("id, title")
      .eq("id", parsed.data.conversationId)
      .eq("workspace_id", workspaceId)
      .eq("user_id", auth.user.id)
      .maybeSingle();

    if (convErr || !existingConv) {
      return NextResponse.json({ error: "Conversation not found or forbidden." }, { status: 404 });
    }
    resolvedConvId = existingConv.id;
    conversationTitle = existingConv.title || conversationTitle;
  } else {
    const { data: newConv, error: createErr } = await auth.supabase
      .from("conversations")
      .insert({
        workspace_id: workspaceId,
        user_id: auth.user.id,
        title: conversationTitle,
        language_mode: language,
      })
      .select("id, title")
      .single();

    if (createErr || !newConv) {
      return NextResponse.json({ error: "Unable to create conversation." }, { status: 500 });
    }
    resolvedConvId = newConv.id;
    conversationTitle = newConv.title || conversationTitle;
    isNewConversation = true;
  }

  const conversationId: string = resolvedConvId;

  // Handle retry or duplicate clientRequestId safely without inserting duplicate user turns
  let userMessageId: string | null = null;
  let assistantMessageId: string | null = null;
  const excludeIds: string[] = [];

  if (retryAssistantMessageId) {
    const { data: targetAsst } = await auth.supabase
      .from("conversation_messages")
      .select("id")
      .eq("id", retryAssistantMessageId)
      .eq("conversation_id", conversationId)
      .eq("workspace_id", workspaceId)
      .eq("user_id", auth.user.id)
      .eq("role", "assistant")
      .maybeSingle();

    if (!targetAsst) {
      return NextResponse.json({ error: "Target assistant message not found." }, { status: 404 });
    }
    assistantMessageId = targetAsst.id;
    excludeIds.push(targetAsst.id);

    await updateConversationMessageSafe(auth.supabase, {
      id: targetAsst.id,
      conversationId,
      workspaceId,
      userId: auth.user.id,
      content: "",
      status: "streaming",
      metadata: { retriedAt: new Date().toISOString() },
    });
  } else {
    if (clientRequestId) {
      const { data: existingUserMsg } = await auth.supabase
        .from("conversation_messages")
        .select("id")
        .eq("conversation_id", conversationId)
        .eq("user_id", auth.user.id)
        .eq("role", "user")
        .eq("client_request_id", clientRequestId)
        .maybeSingle();

      if (existingUserMsg) {
        userMessageId = existingUserMsg.id;
      }
    }

    if (!userMessageId) {
      const userInsert = await insertConversationMessageSafe(auth.supabase, {
        conversationId,
        workspaceId,
        userId: auth.user.id,
        role: "user",
        content: message,
        status: "completed",
        clientRequestId: clientRequestId ?? null,
      });
      if (!userInsert.id && !userInsert.duplicate) {
        return NextResponse.json({ error: "Failed to persist user message." }, { status: 500 });
      }
      userMessageId = userInsert.id;
    }

    if (userMessageId) excludeIds.push(userMessageId);

    const asstInsert = await insertConversationMessageSafe(auth.supabase, {
      conversationId,
      workspaceId,
      userId: auth.user.id,
      role: "assistant",
      content: "",
      status: "streaming",
      clientRequestId: clientRequestId ? `asst-${clientRequestId}` : null,
    });
    if (asstInsert.id) {
      assistantMessageId = asstInsert.id;
      excludeIds.push(asstInsert.id);
    } else if (asstInsert.duplicate && clientRequestId) {
      const { data: existingAsst } = await auth.supabase
        .from("conversation_messages")
        .select("id")
        .eq("conversation_id", conversationId)
        .eq("user_id", auth.user.id)
        .eq("role", "assistant")
        .eq("client_request_id", `asst-${clientRequestId}`)
        .maybeSingle();
      assistantMessageId = existingAsst?.id ?? null;
      if (assistantMessageId) excludeIds.push(assistantMessageId);
    }
  }

  const backgroundTasks: Promise<unknown>[] = [];
  const scheduleBackgroundTask = (task: Promise<unknown>) => {
    backgroundTasks.push(task.catch(() => undefined));
  };

  // Update conversation timestamp asynchronously without blocking stream startup
  scheduleBackgroundTask(
    Promise.resolve(
      auth.supabase
        .from("conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", conversationId)
        .eq("workspace_id", workspaceId)
        .eq("user_id", auth.user.id)
    )
  );

  // Execute explicit remember/forget or lightweight proposal detection before context assembly
  const memoryOutcome = retryAssistantMessageId
    ? { event: null, systemFactNote: null }
    : await handleConversationalMemoryAction({
        supabase: auth.supabase,
        userId: auth.user.id,
        workspaceId,
        conversationId,
        message,
      });

  // Assemble contextual intelligence strictly scoped to active user + workspace
  const ctx = await assembleAuthorizedContext({
    supabase: auth.supabase,
    userId: auth.user.id,
    workspaceId,
    conversationId,
    excludeMessageIds: excludeIds,
    currentQuery: message,
    scheduleBackgroundTask,
  });

  const abortController = new AbortController();
  const onRequestAbort = () => abortController.abort();
  request.signal.addEventListener("abort", onRequestAbort, { once: true });

  let resolveStreamWork!: () => void;
  const streamWorkPromise = new Promise<void>((resolve) => {
    resolveStreamWork = resolve;
  });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let accumulated = "";
      let streamClosed = false;

      const safeEnqueue = (chunk: Uint8Array) => {
        if (streamClosed || request.signal.aborted) return;
        try {
          controller.enqueue(chunk);
        } catch {
          streamClosed = true;
        }
      };

      const safeClose = () => {
        if (streamClosed) return;
        streamClosed = true;
        try {
          controller.close();
        } catch {
          // Ignore already closed stream
        }
      };

      safeEnqueue(
        sseFrame("meta", {
          conversationId,
          conversationTitle,
          isNewConversation,
          userMessageId,
          assistantMessageId,
          memoriesUsedCount: ctx.memoriesUsedCount,
          retrievalMode: ctx.retrievalMode,
          workspaceName: ctx.workspaceName,
          workspaceScope: ctx.workspaceScope,
        })
      );

      if (memoryOutcome.event) {
        safeEnqueue(sseFrame("memory_event", memoryOutcome.event));
      }

      try {
        const contextHistory =
          retryAssistantMessageId && ctx.history.at(-1)?.role === "user"
            ? ctx.history.slice(0, -1)
            : ctx.history;

        const result = await runAiStreaming(
          {
            scope: ctx.workspaceScope,
            language: language === "auto" ? ctx.preferences.preferred_language : language,
            messages: [...contextHistory, { role: "user", content: message }],
          },
          `user:${auth.user.id}`,
          {
            onDelta(textChunk) {
              accumulated += textChunk;
              safeEnqueue(sseFrame("delta", { text: textChunk }));
            },
          },
          abortController.signal,
          {
            workspaceName: ctx.workspaceName,
            memoriesBlock: ctx.memoriesBlock,
            memoryActionNote: memoryOutcome.systemFactNote,
            autonomyLevel: ctx.preferences.autonomy_level,
            personality: ctx.preferences,
            verifiedUser: {
              authenticated: true,
              userId: auth.user.id,
              workspaceRole: membership.role,
            },
          }
        );

        const wasAborted =
          request.signal.aborted ||
          abortController.signal.aborted ||
          (result.ok &&
            (result.finishReason === "ABORTED" || result.finishReason === "STREAM_INTERRUPTED"));

        if (result.ok) {
          const isTruncated =
            Boolean(result.truncated) || result.finishReason === "MAX_TOKENS";
          const finalText = (result.reply || accumulated).trim();
          const finalStatus = wasAborted || isTruncated ? "interrupted" : "completed";

          if (assistantMessageId) {
            await updateConversationMessageSafe(auth.supabase, {
              id: assistantMessageId,
              conversationId,
              workspaceId,
              userId: auth.user.id,
              content: finalText,
              provider: result.provider,
              model: result.model,
              status: finalStatus,
              tokenUsage: (result.usage ?? null) as Record<string, unknown> | null,
              metadata: {
                finishReason: result.finishReason ?? null,
                truncated: isTruncated,
                memoriesUsedCount: ctx.memoriesUsedCount,
              },
            });
          }

          await recordAuditEvent(auth.supabase, {
            userId: auth.user.id,
            workspaceId,
            action: wasAborted
              ? "chat.interrupted"
              : isTruncated
                ? "chat.truncated"
                : "chat.completed",
            resourceType: "conversation",
            resourceId: conversationId,
            metadata: {
              provider: result.provider,
              model: result.model,
              truncated: isTruncated,
              memoriesUsedCount: ctx.memoriesUsedCount,
            },
          });

          safeEnqueue(
            sseFrame("done", {
              conversationId,
              messageId: assistantMessageId,
              provider: result.provider,
              model: result.model,
              status: finalStatus,
              truncated: isTruncated,
              usage: result.usage,
            })
          );
        } else {
          const partialText = accumulated.trim();
          const fallbackStatus = partialText ? "interrupted" : "error";

          if (assistantMessageId) {
            await updateConversationMessageSafe(auth.supabase, {
              id: assistantMessageId,
              conversationId,
              workspaceId,
              userId: auth.user.id,
              content: partialText,
              status: fallbackStatus,
              metadata: {
                errorCode: result.code,
                errorMessage: result.message,
              },
            });
          }

          await recordAuditEvent(auth.supabase, {
            userId: auth.user.id,
            workspaceId,
            action: "chat.error",
            resourceType: "conversation",
            resourceId: conversationId,
            outcome: "error",
            metadata: { code: result.code, status: result.status },
          });

          safeEnqueue(
            sseFrame("error", {
              conversationId,
              messageId: assistantMessageId,
              status: result.status,
              code: result.code,
              message: result.message,
              retryable: Boolean(result.retryable),
              partialSaved: Boolean(partialText),
            })
          );
        }
      } catch {
        const partialText = accumulated.trim();
        const fallbackStatus = partialText ? "interrupted" : "error";
        if (assistantMessageId) {
          await updateConversationMessageSafe(auth.supabase, {
            id: assistantMessageId,
            conversationId,
            workspaceId,
            userId: auth.user.id,
            content: partialText,
            status: fallbackStatus,
            metadata: { errorCode: "stream_exception" },
          });
        }
        safeEnqueue(
          sseFrame("error", {
            conversationId,
            messageId: assistantMessageId,
            status: 500,
            code: "stream_exception",
            message: "Unexpected interruption during AI streaming.",
            retryable: true,
            partialSaved: Boolean(partialText),
          })
        );
      } finally {
        request.signal.removeEventListener("abort", onRequestAbort);
        safeClose();
        resolveStreamWork();
      }
    },
    cancel() {
      abortController.abort();
    },
  });

  // Ensure Vercel/serverless waits for aborted partial-response persistence & deferred DB tracking before teardown.
  try {
    after(async () => {
      await Promise.allSettled([streamWorkPromise, ...backgroundTasks]);
    });
  } catch {
    // Non-Next test harness fallback: tasks settle asynchronously on microtask/event loop
  }

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
