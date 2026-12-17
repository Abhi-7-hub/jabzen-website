"use client";

import dynamic from "next/dynamic";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { LivingCore } from "@/components/cosmos/LivingCore";

const JabzenWorkspace = dynamic(
  () => import("@/components/workspace/JabzenWorkspace").then((mod) => mod.JabzenWorkspace),
  { ssr: false }
);
import type { AiAvailabilityStatus } from "@/lib/ai/types";
import type { RetrievalMode } from "@/lib/ai/memory-retrieval";
import type { CapabilityDescriptor } from "@/lib/capabilities/registry";
import {
  extractDefaultPersonalityConfig,
  type PersonalityConfig,
} from "@/lib/dna/types";
import type { EvaluationComparisonReport } from "@/lib/evolution/evaluator";
import type {
  DbAuditLogRecord,
  DbConversation,
  DbConversationMessage,
  DbEvolutionProposal,
  DbMemoryProposal,
  DbMemoryRecord,
  DbWorkspaceSummary,
  SessionStatus,
} from "@/types/database";
import type {
  AutonomyLevel,
  ChatTurn,
  CoreActivityState,
  LanguageMode,
  MemoryRecord,
  WorkspacePanelId,
  WorkspaceScope,
} from "@/types/workspace";

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const VALID_DB_CATEGORIES = new Set([
  "personal",
  "professional",
  "preference",
  "communication",
  "conversation",
  "project",
  "task",
  "goal",
  "routine",
  "relationship",
  "decision",
  "feedback",
  "workflow",
  "team",
  "behavioural",
  "confirmed_fact",
  "unconfirmed_info",
]);

function mapDbMemoryToUi(
  row: DbMemoryRecord & { conflictHint?: string },
  workspaceName: string
): MemoryRecord {
  return {
    id: row.id,
    category: (VALID_DB_CATEGORIES.has(row.category)
      ? row.category
      : "professional") as MemoryRecord["category"],
    title: row.title,
    content: row.content,
    source: row.source,
    timestamp: new Date(row.created_at).toLocaleDateString(),
    updatedAt: row.updated_at,
    ownership: workspaceName,
    confidence: Number(row.confidence ?? 1),
    confirmationStatus: row.confirmation_status,
    retentionPolicy: row.retention_policy,
    visibility: row.visibility,
    importance: row.importance ?? 3,
    embeddingStatus: row.embedding_status ?? "pending",
    embeddingProvider: row.embedding_provider ?? null,
    embeddingModel: row.embedding_model ?? null,
    embeddingError: row.embedding_error ?? null,
    sourceConversationId: row.source_conversation_id ?? null,
    lastRetrievedAt: row.last_retrieved_at ?? null,
    retrievalCount: row.retrieval_count ?? 0,
    semanticSimilarity: row.semantic_similarity,
    lexicalScore: row.lexical_score,
    combinedScore: row.combined_score,
  };
}

function mapDbMessageToUi(row: DbConversationMessage): ChatTurn {
  const timeStr = new Date(row.created_at).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  return {
    id: row.id,
    role: row.role === "user" ? "user" : "assistant",
    content: row.content,
    timestamp:
      row.role === "assistant" && row.provider
        ? `${row.provider}${row.model ? ` · ${row.model}` : ""} · ${timeStr}`
        : timeStr,
    status: row.status || "completed",
    provider: row.provider,
    model: row.model,
  };
}

function makeClientRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function JabzenUniverse() {
  const [coreState, setCoreState] = useState<CoreActivityState>("idle");
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [micConsentOpen, setMicConsentOpen] = useState(false);
  const [micGranted, setMicGranted] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [aiProviderStatus, setAiProviderStatus] = useState<AiAvailabilityStatus | null>(null);
  const [aiModel, setAiModel] = useState<string | null>(null);
  const [databaseSchemaReady, setDatabaseSchemaReady] = useState<boolean | null>(null);
  const [isSending, setIsSending] = useState(false);

  const [scope, setScope] = useState<WorkspaceScope>("personal");
  const [language, setLanguage] = useState<LanguageMode>("auto");
  const [autonomyLevel, setAutonomyLevel] = useState<AutonomyLevel>(2);
  const [activePanel, setActivePanel] = useState<WorkspacePanelId>("conversation");

  const [session, setSession] = useState<SessionStatus>({
    supabaseConfigured: false,
    authenticated: false,
    userId: null,
    email: null,
    workspaces: [],
  });
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [memoryProposals, setMemoryProposals] = useState<DbMemoryProposal[]>([]);
  const [memoryRetrievalMode, setMemoryRetrievalMode] = useState<RetrievalMode | null>(null);
  const [embeddingConfig, setEmbeddingConfig] = useState<{
    configured: boolean;
    provider: string;
    model: string | null;
  } | null>(null);
  const [memoryLearningConsent, setMemoryLearningConsent] = useState(false);
  const [evolutionConsent, setEvolutionConsent] = useState(false);
  const [memoryNotice, setMemoryNotice] = useState<string | null>(null);
  const [personality, setPersonality] = useState<PersonalityConfig>(() =>
    extractDefaultPersonalityConfig()
  );
  const [constitutionSummary, setConstitutionSummary] = useState<{
    version: string;
    valid: boolean;
    integrityHash: string;
  } | null>(null);
  const [capabilities, setCapabilities] = useState<CapabilityDescriptor[]>([]);
  const [evolutionProposals, setEvolutionProposals] = useState<DbEvolutionProposal[]>([]);
  const [evalReport, setEvalReport] = useState<EvaluationComparisonReport | null>(null);
  const [dnaNotice, setDnaNotice] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<DbAuditLogRecord[]>([]);
  const [dbErrorNotice, setDbErrorNotice] = useState<string | null>(null);

  const [conversations, setConversations] = useState<DbConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [conversationSearch, setConversationSearch] = useState("");
  const [messages, setMessages] = useState<ChatTurn[]>([]);

  const recognitionRef = useRef<SpeechRecLike | null>(null);
  const consentDialogRef = useRef<HTMLDialogElement | null>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  const loadedWsRef = useRef<string | null>(null);
  const activeWsIdRef = useRef<string | null>(activeWorkspaceId);
  const scopeRef = useRef<WorkspaceScope>(scope);
  const userRef = useRef(session.userId);
  const sessionSequence = useRef(0);
  const historySequence = useRef(0);
  const listSequence = useRef(0);
  const hasActiveChatRef = useRef(false);
  activeWsIdRef.current = activeWorkspaceId;
  scopeRef.current = scope;
  hasActiveChatRef.current = isSending || Boolean(activeConversationId) || messages.length > 0;

  // Sync real network offline/online events to core state
  useEffect(() => {
    const syncOnline = () => {
      if (!navigator.onLine) setCoreState("offline");
      else setCoreState((prev) => (prev === "offline" ? "idle" : prev));
    };
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, []);

  const clearPrivateView = useCallback(() => {
    ++historySequence.current;
    ++listSequence.current;
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
    setIsSending(false);
    loadedWsRef.current = null;
    setActiveConversationId(null);
    setMessages([]);
    setConversations([]);
    setConversationSearch("");
    setMemories([]);
    setMemoryProposals([]);
    setMemoryRetrievalMode(null);
    setEvalReport(null);
    setEvolutionProposals([]);
    setAuditLogs([]);
    setMemoryLearningConsent(false);
    setEvolutionConsent(false);
    setMemoryNotice(null);
    setDnaNotice(null);
    setDbErrorNotice(null);
  }, []);

  const refreshSessionAndHealth = useCallback(async () => {
    const sequence = ++sessionSequence.current;
    try {
      const [healthRes, sessionRes] = await Promise.all([
        fetch("/api/health"),
        fetch("/api/auth/session"),
      ]);
      const healthData = (await healthRes.json()) as {
        connections?: {
          aiProviderConfigured?: boolean;
          aiProviderStatus?: AiAvailabilityStatus;
          aiModel?: string | null;
          databaseSchemaReady?: boolean | null;
        };
      };
      if (sequence !== sessionSequence.current) return;
      setAiConfigured(Boolean(healthData?.connections?.aiProviderConfigured));
      setAiProviderStatus(healthData?.connections?.aiProviderStatus ?? null);
      setAiModel(healthData?.connections?.aiModel ?? null);
      setDatabaseSchemaReady(healthData?.connections?.databaseSchemaReady ?? null);

      const sessionData = (await sessionRes.json()) as SessionStatus;
      if (!sessionRes.ok || !Array.isArray(sessionData?.workspaces)) {
        throw new Error("Workspace session unavailable");
      }
      if (sequence !== sessionSequence.current) return;
      if (sessionData.userId !== userRef.current) {
        clearPrivateView();
        userRef.current = sessionData.userId;
        activeWsIdRef.current = null;
        setPersonality(extractDefaultPersonalityConfig());
        setLanguage("auto");
        setAutonomyLevel(2);
      }
      setSession(sessionData);

      if (sessionData.authenticated && sessionData.workspaces.length > 0) {
        const currentMatch = activeWsIdRef.current
          ? sessionData.workspaces.find((w) => w.id === activeWsIdRef.current)
          : undefined;
        const chosen =
          currentMatch ||
          sessionData.workspaces.find((w) => w.type === scopeRef.current) ||
          sessionData.workspaces[0];
        if (activeWsIdRef.current && !currentMatch) clearPrivateView();
        setActiveWorkspaceId(chosen.id);
        setScope(chosen.type);
      } else {
        if (activeWsIdRef.current) clearPrivateView();
        setActiveWorkspaceId(null);
      }
    } catch {
      if (sequence === sessionSequence.current) setAiConfigured(false);
    }
  }, [clearPrivateView]);

  // Preload workspace chunk gently after initial paint so double-click feels instant without blocking '/' FCP
  useEffect(() => {
    const win = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const preload = () => {
      void import("@/components/workspace/JabzenWorkspace");
    };
    if (typeof win.requestIdleCallback === "function") {
      const id = win.requestIdleCallback(preload, { timeout: 1500 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(preload, 900);
    return () => window.clearTimeout(timer);
  }, []);

  // Check health and auth session when workspace opens
  useEffect(() => {
    if (!workspaceOpen) return;
    void refreshSessionAndHealth();
  }, [workspaceOpen, refreshSessionAndHealth]);

  const selectWorkspaceCleanly = useCallback((wsId: string, wsType?: WorkspaceScope) => {
    if (wsId === activeWorkspaceId) return;
    clearPrivateView();
    setActiveWorkspaceId(wsId);
    if (wsType) setScope(wsType);
  }, [activeWorkspaceId, clearPrivateView]);

  const handleScopeChange = useCallback(
    (nextScope: WorkspaceScope) => {
      if (session.authenticated) {
        const match = session.workspaces.find((w) => w.type === nextScope);
        if (!match) {
          const label = nextScope === "professional" ? "Professional" : "Personal";
          setDbErrorNotice(
            `No ${label} workspace exists yet. Create a ${label} workspace below to keep ${label} data strictly isolated from Personal.`
          );
          setActivePanel("settings");
          return;
        }
        setDbErrorNotice(null);
        if (match.id !== activeWorkspaceId) {
          selectWorkspaceCleanly(match.id, match.type);
        } else {
          setScope(match.type);
        }
        return;
      }
      setScope(nextScope);
    },
    [session.authenticated, session.workspaces, activeWorkspaceId, selectWorkspaceCleanly]
  );

  const loadConversationMessages = useCallback(
    async (convId: string, wsId: string) => {
      const sequence = ++historySequence.current;
      const res = await fetch(
        `/api/conversations/${encodeURIComponent(convId)}?workspaceId=${encodeURIComponent(wsId)}`
      );
      if (!res.ok) return;
      const json = (await res.json()) as {
        conversation?: DbConversation;
        messages?: DbConversationMessage[];
      };
      if (sequence !== historySequence.current || activeWsIdRef.current !== wsId ||
          streamAbortRef.current || json.conversation?.id !== convId) return;
      if (json.conversation) {
        setActiveConversationId(json.conversation.id);
      }
      setMessages((json.messages ?? []).map(mapDbMessageToUi));
    },
    []
  );

  const fetchConversationsList = useCallback(
    async (wsId: string, q = ""): Promise<DbConversation[]> => {
      const sequence = ++listSequence.current;
      const params = new URLSearchParams({ workspaceId: wsId });
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/conversations?${params.toString()}`);
      if (!res.ok) return [];
      const json = (await res.json()) as { conversations?: DbConversation[] };
      const list = json.conversations ?? [];
      if (sequence !== listSequence.current || activeWsIdRef.current !== wsId) return [];
      setConversations(list);
      return list;
    },
    []
  );

  // Load workspace memories, preferences, audit logs, and restore most recent conversation
  useEffect(() => {
    if (!workspaceOpen || !session.authenticated || !activeWorkspaceId) {
      if (!session.authenticated) {
        if (workspaceOpen) {
          void import("@/lib/workspace-data").then((m) => {
            if (!userRef.current) setMemories(m.INITIAL_MEMORIES);
          });
        }
        setMemoryProposals([]);
        setMemoryRetrievalMode(null);
        setEvolutionProposals([]);
        setCapabilities([]);
        setConstitutionSummary(null);
        setEvalReport(null);
        setAuditLogs([]);
        setConversations([]);
        setActiveConversationId(null);
        setMemoryNotice(null);
        setMessages([]);
        loadedWsRef.current = null;
      }
      return;
    }

    const activeWs = session.workspaces.find((w) => w.id === activeWorkspaceId);
    const wsLabel = activeWs ? activeWs.name : "Workspace";

    setMemoryLearningConsent(false);
    setEvolutionConsent(false);
    const initialHistory = historySequence.current;
    let cancelled = false;
    const loadWorkspaceData = async () => {
      setDbErrorNotice(null);
      try {
        const [memRes, propRes, consentRes, prefRes, auditRes, convList, constRes, evoRes] =
          await Promise.all([
            fetch(`/api/memories?workspaceId=${encodeURIComponent(activeWorkspaceId)}`),
            fetch(`/api/memories/proposals?workspaceId=${encodeURIComponent(activeWorkspaceId)}`),
            fetch("/api/consents?workspaceId=" + activeWorkspaceId),
            fetch("/api/preferences"),
            fetch(`/api/audit?workspaceId=${encodeURIComponent(activeWorkspaceId)}`),
            fetchConversationsList(activeWorkspaceId, ""),
            fetch("/api/constitution"),
            fetch(`/api/evolution?workspaceId=${encodeURIComponent(activeWorkspaceId)}`),
          ]);

        if (cancelled) return;

        if (memRes.ok) {
          const memJson = (await memRes.json()) as {
            memories?: DbMemoryRecord[];
            embeddingConfig?: { configured: boolean; provider: string; model: string | null };
          };
          if (cancelled) return;
          setMemories((memJson.memories ?? []).map((m) => mapDbMemoryToUi(m, wsLabel)));
          if (memJson.embeddingConfig) setEmbeddingConfig(memJson.embeddingConfig);
        }
        if (propRes.ok) {
          const propJson = (await propRes.json()) as { proposals?: DbMemoryProposal[] };
          if (cancelled) return;
          setMemoryProposals(propJson.proposals ?? []);
        }
        const effective = consentRes.ok ? await consentRes.json() : {};
        if (cancelled) return;
        setMemoryLearningConsent(effective.memory === true);
        setEvolutionConsent(effective.evolution === true);
        if (prefRes.ok) {
          const prefJson = (await prefRes.json()) as {
            preferences?: Partial<PersonalityConfig> & {
              autonomy_level?: AutonomyLevel;
              voice_enabled?: boolean;
            };
          };
          if (cancelled) return;
          if (prefJson.preferences?.preferred_language) {
            setLanguage(prefJson.preferences.preferred_language);
          }
          if (prefJson.preferences?.autonomy_level) {
            setAutonomyLevel(prefJson.preferences.autonomy_level);
          }
          if (typeof prefJson.preferences?.voice_enabled === "boolean") {
            setMicGranted(prefJson.preferences.voice_enabled);
          }
          if (prefJson.preferences) {
            setPersonality(extractDefaultPersonalityConfig(prefJson.preferences));
          }
        }
        if (constRes.ok) {
          const constJson = (await constRes.json()) as {
            integrity?: { version: string; valid: boolean; integrityHash: string };
            capabilities?: CapabilityDescriptor[];
            evaluationSummary?: EvaluationComparisonReport;
          };
          if (cancelled) return;
          if (constJson.integrity) setConstitutionSummary(constJson.integrity);
          if (constJson.capabilities) setCapabilities(constJson.capabilities);
          if (constJson.evaluationSummary) setEvalReport(constJson.evaluationSummary);
        }
        if (evoRes.ok) {
          const evoJson = (await evoRes.json()) as { proposals?: DbEvolutionProposal[] };
          if (cancelled) return;
          setEvolutionProposals(evoJson.proposals ?? []);
        }
        if (auditRes.ok) {
          const auditJson = (await auditRes.json()) as { auditLogs?: DbAuditLogRecord[] };
          if (cancelled) return;
          setAuditLogs(auditJson.auditLogs ?? []);
        }

        // Restore most recent persisted conversation once when entering workspace after refresh/login,
        // unless the user already started typing/streaming a conversation while initial sync was in flight.
        if (loadedWsRef.current !== activeWorkspaceId) {
          loadedWsRef.current = activeWorkspaceId;
          if (initialHistory === historySequence.current && !hasActiveChatRef.current) {
            if (convList.length > 0) {
              await loadConversationMessages(convList[0].id, activeWorkspaceId);
            } else {
              setActiveConversationId(null);
              setMemoryNotice(null);
              setMessages([]);
            }
          }
        }
      } catch {
        if (!cancelled) {
          setDbErrorNotice("Unable to sync workspace data with Supabase right now.");
        }
      }
    };

    void loadWorkspaceData();
    return () => {
      cancelled = true;
    };
  }, [
    workspaceOpen,
    session.authenticated,
    session.workspaces,
    activeWorkspaceId,
    fetchConversationsList,
    loadConversationMessages,
  ]);

  // Native <dialog> sync for microphone consent
  useEffect(() => {
    const dialog = consentDialogRef.current;
    if (!dialog) return;

    if (micConsentOpen && !dialog.open) {
      dialog.showModal();
    } else if (!micConsentOpen && dialog.open) {
      dialog.close();
    }
  }, [micConsentOpen]);

  useEffect(() => {
    const dialog = consentDialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      setMicConsentOpen(false);
    };
    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, []);

  const streamPersistentTurn = useCallback(
    async (opts: { promptText: string; retryAssistantMessageId?: string; localRetry?: ChatTurn }) => {
      if (!activeWorkspaceId || isSending || streamAbortRef.current) return;

      const controller = new AbortController();
      ++historySequence.current;
      streamAbortRef.current = controller;

      const prior = messages.find((m) => m.id === opts.retryAssistantMessageId);
      let terminal = false;
      let replaced = false;
      const pending = opts.localRetry?.pendingRequest;
      const clientRequestId = opts.retryAssistantMessageId ? undefined : pending?.key ?? makeClientRequestId();
      const tempUserId = opts.retryAssistantMessageId ? null : pending?.userTurnId ?? `u-${clientRequestId}`;
      const tempAsstId = opts.retryAssistantMessageId ?? opts.localRetry?.id ?? `a-${clientRequestId}`;

      if (opts.retryAssistantMessageId || pending) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempAsstId
              ? { ...m, content: "", status: "streaming", timestamp: "Retrying..." }
              : m,
          ),
        );
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: tempUserId!,
            role: "user",
            content: opts.promptText,
            timestamp: "Now",
            status: "completed",
          },
          {
            id: tempAsstId,
            pendingRequest: { key: clientRequestId!, userTurnId: tempUserId!, language },
            role: "assistant",
            content: "",
            timestamp: "Streaming...",
            status: "streaming",
          },
        ]);
      }

      setMemoryNotice(null);
      setIsSending(true);
      setCoreState("thinking");

      let boundAsstId = tempAsstId;
      let boundConvId = activeConversationId;

      try {
        const response = await fetch("/api/ai/chat/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            workspaceId: activeWorkspaceId,
            conversationId: activeConversationId || undefined,
            message: opts.promptText,
            language: pending?.language ?? language,
            clientRequestId,
            retryAssistantMessageId: opts.retryAssistantMessageId,
          }),
        });

        if (streamAbortRef.current !== controller) return;
        const contentType = response.headers.get("content-type") || "";
        if (!response.ok || !contentType.includes("text/event-stream") || !response.body) {
          let errMsg = `Server responded with HTTP ${response.status}.`;
          let configuredFlag = true;
          try {
            const errJson = (await response.json()) as {
              message?: string;
              error?: string;
              configured?: boolean;
            };
            errMsg = errJson.message || errJson.error || errMsg;
            if (typeof errJson.configured === "boolean") configuredFlag = errJson.configured;
          } catch {
            // Non-JSON error body
          }
          setAiConfigured(configuredFlag);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === boundAsstId
                ? { ...m, content: errMsg, status: "error", timestamp: "System Notice" }
                : m,
            ),
          );
          setCoreState("attention");
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8", { fatal: true });
        let buffer = "";
        let currentEvent = "message";

        const processSseLine = (rawLine: string) => {
          if (terminal || streamAbortRef.current !== controller) return;
          const line = rawLine.trimEnd();
          if (!line) {
            currentEvent = "message";
            return;
          }
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim();
            return;
          }
          if (!line.startsWith("data:")) return;

          const jsonStr = line.slice(5).trim();
          if (!jsonStr) return;

          let payload: Record<string, unknown>;
          try {
            payload = JSON.parse(jsonStr) as Record<string, unknown>;
          } catch {
            throw new Error("Invalid stream event");
          }

          if (currentEvent === "meta") {
            const serverConvId = payload.conversationId as string | undefined;
            const serverUserId = payload.userMessageId as string | undefined;
            const serverAsstId = payload.assistantMessageId as string | undefined;
            const memoriesUsedCount = (payload.memoriesUsedCount as number | undefined) ?? 0;

            if (serverConvId) {
              boundConvId = serverConvId;
              setActiveConversationId(serverConvId);
            }
            if (serverUserId && tempUserId) {
              setMessages((prev) =>
                prev.map((m) => (m.id === tempUserId ? { ...m, id: serverUserId } : m)),
              );
            }
            if (serverAsstId) {
              const prevTarget = boundAsstId;
              boundAsstId = serverAsstId;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === prevTarget ? { ...m, id: serverAsstId, memoriesUsedCount } : m,
                ),
              );
            }
          } else if (currentEvent === "memory_event") {
            const action = payload.action as string | undefined;
            const summary = (payload.summary as string | undefined) || null;
            const prop = payload.proposal as DbMemoryProposal | undefined;
            if (summary) setMemoryNotice(summary);
            if (action === "proposed" && prop) {
              setMemoryProposals((prev) => [prop, ...prev.filter((p) => p.id !== prop.id)]);
            } else if (
              (action === "saved" || action === "deleted" || action === "duplicate") &&
              activeWorkspaceId
            ) {
              const activeWs = session.workspaces.find((w) => w.id === activeWorkspaceId);
              void fetch(`/api/memories?workspaceId=${encodeURIComponent(activeWorkspaceId)}`)
                .then((r) => (r.ok ? r.json() : null))
                .then((j: { memories?: DbMemoryRecord[] } | null) => {
                  if (j?.memories && activeWsIdRef.current === activeWorkspaceId && userRef.current === session.userId) {
                    setMemories(
                      j.memories.map((m) => mapDbMemoryToUi(m, activeWs?.name || "Workspace")),
                    );
                  }
                });
            }
          } else if (currentEvent === "delta") {
            const textChunk = (payload.text as string) || "";
            if (textChunk) {
              setCoreState("speaking");
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === boundAsstId ? { ...m, content: `${m.content}${textChunk}` } : m,
                ),
              );
            }
          } else if (currentEvent === "done") {
            const provider = payload.provider as string | undefined;
            const model = payload.model as string | undefined;
            if (payload.status !== "completed" && payload.status !== "interrupted")
              throw new Error("Invalid terminal status");
            const status = payload.status;
            terminal = true;
            replaced = status === "completed";
            const truncated = Boolean(payload.truncated);

            setAiConfigured(true);
            setAiProviderStatus("available");
            if (model) setAiModel(model);

            setMessages((prev) =>
              prev.map((m) =>
                m.id === boundAsstId
                  ? {
                      ...m,
                      status,
                      provider: provider ?? null,
                      model: model ?? null,
                      content:
                        truncated && !m.content.includes("[Output limit")
                          ? `${m.content}\n\n[Output limit reached — ask me to continue if needed.]`
                          : m.content,
                      timestamp: provider && model ? `${provider} · ${model}` : provider || "Completed",
                    }
                  : m,
              ),
            );
            setCoreState(status === "interrupted" ? "attention" : "completed");
          } else if (currentEvent === "error") {
            terminal = true;
            const statusNum = Number(payload.status || 502);
            const errCode = payload.code as string | undefined;
            const msgText = (payload.message as string) || "Provider error.";
            const partialSaved = Boolean(payload.partialSaved);

            if (statusNum === 429) setAiProviderStatus("quota_exceeded");
            else if (errCode === "configuration_required") setAiProviderStatus("not_configured");
            else if (statusNum >= 500) setAiProviderStatus("degraded");

            setMessages((prev) =>
              prev.map((m) =>
                m.id === boundAsstId
                  ? {
                      ...m,
                      status: partialSaved ? "interrupted" : "error",
                      content: m.content ? `${m.content}\n\n[${msgText}]` : msgText,
                      timestamp: partialSaved ? "Interrupted" : "System Notice",
                    }
                  : m,
              ),
            );
            setCoreState("attention");
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? "";

          for (const rawLine of lines) {
            processSseLine(rawLine);
          }
        }

        // Flush any final SSE event buffered at EOF
        buffer += decoder.decode();
        if (buffer.trim()) {
          for (const rawLine of buffer.split(/\r?\n/)) {
            processSseLine(rawLine);
          }
        }
        if (!terminal) throw new Error("Stream ended before confirmation");
      } catch (err) {
        if (terminal || streamAbortRef.current !== controller) return;
        const isUserAbort =
          controller.signal.aborted || (err instanceof Error && err.name === "AbortError");
        setMessages((prev) =>
          prev.map((m) =>
            m.id === boundAsstId
              ? {
                  ...m,
                  status: isUserAbort || m.content ? "interrupted" : "error",
                  content: isUserAbort
                    ? m.content || "(Stopped before output began.)"
                    : m.content || "Network interruption while streaming response.",
                  timestamp: isUserAbort ? "Interrupted" : "Network Error",
                }
              : m,
          ),
        );
        setCoreState(isUserAbort ? "attention" : "error");
      } finally {
        if (prior?.content && !replaced) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === prior.id
                ? { ...prior, timestamp: "Retry incomplete · previous answer retained" }
                : m,
            ),
          );
        }
        if (streamAbortRef.current === controller) {
          streamAbortRef.current = null;
          setIsSending(false);
        }
        if (activeWorkspaceId && activeWsIdRef.current === activeWorkspaceId && userRef.current === session.userId) {
          void fetchConversationsList(activeWorkspaceId, conversationSearch);
          if (boundConvId) setActiveConversationId(boundConvId);
        }
        window.setTimeout(() => {
          setCoreState((prev) =>
            prev === "completed" || prev === "attention" || prev === "error" || prev === "speaking"
              ? "idle"
              : prev,
          );
        }, 1200);
      }
    },
    [
      activeWorkspaceId,
      activeConversationId,
      session.userId,
      session.workspaces,
      messages,
      isSending,
      language,
      conversationSearch,
      fetchConversationsList,
    ],
  );

  const handleSendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isSending) return;

      if (session.authenticated && activeWorkspaceId) {
        await streamPersistentTurn({ promptText: trimmed });
        return;
      }

      // When Supabase is configured but signed out, fail closed via /api/ai/chat
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: "user", content: trimmed, timestamp: "Now", status: "completed" },
      ]);
      setMemoryNotice(null);
      setIsSending(true);
      setCoreState("thinking");

      try {
        const historyPayload = messages
          .filter((turn) => turn.timestamp !== "System Notice" && turn.timestamp !== "Network Error")
          .slice(-10)
          .map((turn) => ({ role: turn.role, content: turn.content }));

        const response = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: trimmed, scope, language, history: historyPayload }),
        });
        const data = (await response.json()) as {
          configured?: boolean;
          code?: string;
          truncated?: boolean;
          reply?: string;
          provider?: string;
          model?: string;
          message?: string;
          error?: string;
        };
        setAiConfigured(Boolean(data.configured));
        setMessages((prev) => [
          ...prev,
          {
            id: `sys-${Date.now()}`,
            role: "assistant",
            content: data.reply || data.message || data.error || `HTTP ${response.status}`,
            status: response.ok ? (data.truncated ? "interrupted" : "completed") : "error",
            timestamp: data.reply && data.provider ? `${data.provider}` : "System Notice",
          },
        ]);
        setCoreState(response.ok && !data.truncated ? "completed" : "attention");
      } catch {
        setAiProviderStatus("unreachable");
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: "assistant",
            content: "Unable to reach /api/ai/chat. Check that the local server is running.",
            status: "error",
            timestamp: "Network Error",
          },
        ]);
        setCoreState("error");
      } finally {
        setIsSending(false);
        window.setTimeout(() => {
          setCoreState((prev) =>
            prev === "completed" || prev === "attention" || prev === "error" ? "idle" : prev
          );
        }, 1200);
      }
    },
    [
      isSending,
      session.authenticated,
      activeWorkspaceId,
      streamPersistentTurn,
      messages,
      scope,
      language,
    ]
  );

  const handleStopStreaming = useCallback(() => {
    streamAbortRef.current?.abort();
  }, []);

  const handleRetryMessage = useCallback(
    async (assistantMsgId: string) => {
      if (isSending || !session.authenticated || !activeWorkspaceId) return;
      const idx = messages.findIndex((m) => m.id === assistantMsgId);
      if (idx === -1) return;
      let userPrompt = "";
      for (let i = idx - 1; i >= 0; i--) {
        if (messages[i].role === "user") {
          userPrompt = messages[i].content;
          break;
        }
      }
      if (!userPrompt) return;
      const isPersistedUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        assistantMsgId
      );
      if (!isPersistedUuid) {
        if (!messages[idx].pendingRequest) return;
        await streamPersistentTurn({ promptText: userPrompt, localRetry: messages[idx] });
        return;
      }
      await streamPersistentTurn({
        promptText: userPrompt,
        retryAssistantMessageId: assistantMsgId,
      });
    },
    [isSending, session.authenticated, activeWorkspaceId, messages, streamPersistentTurn]
  );

  const handleNewConversation = useCallback(() => {
    if (isSending) return;
    ++historySequence.current;
    setActiveConversationId(null);
    setMemoryNotice(null);
    setMessages([]);
  }, [isSending]);

  const handleSelectConversation = useCallback(
    async (convId: string) => {
      if (isSending || !activeWorkspaceId) return;
      await loadConversationMessages(convId, activeWorkspaceId);
    },
    [isSending, activeWorkspaceId, loadConversationMessages]
  );

  const handleRenameConversation = useCallback(
    async (convId: string, title: string) => {
      if (!activeWorkspaceId || !title.trim()) return;
      const res = await fetch(`/api/conversations/${encodeURIComponent(convId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId: activeWorkspaceId, title: title.trim() }),
      });
      if (res.ok) {
        await fetchConversationsList(activeWorkspaceId, conversationSearch);
      }
    },
    [activeWorkspaceId, conversationSearch, fetchConversationsList]
  );

  const handleDeleteConversation = useCallback(
    async (convId: string) => {
      if (!activeWorkspaceId) return;
      const res = await fetch(
        `/api/conversations/${encodeURIComponent(convId)}?workspaceId=${encodeURIComponent(activeWorkspaceId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        const list = await fetchConversationsList(activeWorkspaceId, conversationSearch);
        if (activeConversationId === convId) {
          if (list.length > 0) {
            await loadConversationMessages(list[0].id, activeWorkspaceId);
          } else {
            setActiveConversationId(null);
            setMemoryNotice(null);
            setMessages([]);
          }
        }
      }
    },
    [
      activeWorkspaceId,
      activeConversationId,
      conversationSearch,
      fetchConversationsList,
      loadConversationMessages,
    ]
  );

  const handleSearchConversations = useCallback(
    async (q: string) => {
      setConversationSearch(q);
      if (!activeWorkspaceId || !session.authenticated) return;
      await fetchConversationsList(activeWorkspaceId, q);
    },
    [activeWorkspaceId, session.authenticated, fetchConversationsList]
  );

  const beginVoiceSession = useCallback(() => {
    if (coreState === "listening" && recognitionRef.current) {
      recognitionRef.current.stop();
      setCoreState("idle");
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!Rec) {
      setCoreState("attention");
      setVoiceNotice("Browser SpeechRecognition API is unavailable in this browser. Use text input.");
      setWorkspaceOpen(true);
      return;
    }

    setVoiceNotice(null);
    const rec = new Rec();
    rec.lang = language === "hi" ? "hi-IN" : "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    recognitionRef.current = rec;

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setWorkspaceOpen(true);
        void handleSendMessage(transcript);
      } else {
        setCoreState("idle");
      }
    };

    rec.onerror = () => {
      setCoreState("error");
      setVoiceNotice("Microphone permission denied or voice capture failed.");
      window.setTimeout(() => setCoreState("idle"), 1600);
    };

    rec.onend = () => {
      setCoreState((prev) => (prev === "listening" ? "idle" : prev));
    };

    setCoreState("listening");
    rec.start();
  }, [coreState, language, handleSendMessage]);

  const handleSingleCoreActivate = () => {
    if (!micGranted) {
      setMicConsentOpen(true);
      return;
    }
    beginVoiceSession();
  };

  const handleGrantMic = async () => {
    setMicConsentOpen(false);
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      }
      setMicGranted(true);
      if (session.authenticated) {
        void fetch("/api/consents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workspaceId: activeWorkspaceId,
            consentScope: "microphone",
            granted: true,
          }),
        });
      }
      beginVoiceSession();
    } catch {
      setCoreState("error");
      setVoiceNotice("Microphone permission was not granted.");
      window.setTimeout(() => setCoreState("idle"), 1600);
    }
  };

  // Async results belong to the account and workspace that requested them.
  const isCurrentView = () =>
    userRef.current === session.userId && activeWsIdRef.current === activeWorkspaceId;

  const handleAddMemory = async (
    title: string,
    content: string,
    category: MemoryRecord["category"],
    options?: {
      importance?: number;
      visibility?: MemoryRecord["visibility"];
      retentionPolicy?: MemoryRecord["retentionPolicy"];
    }
  ) => {
    setMemoryNotice(null);
    if (session.authenticated && activeWorkspaceId) {
      const dbCategory = VALID_DB_CATEGORIES.has(category) ? category : "professional";
      const res = await fetch("/api/memories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: activeWorkspaceId,
          category: dbCategory,
          title,
          content,
          source: "User Confirmed",
          confirmationStatus: "confirmed",
          visibility: options?.visibility || "private",
          retentionPolicy: options?.retentionPolicy || "persistent",
          importance: options?.importance ?? 3,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        memory?: DbMemoryRecord;
        duplicate?: boolean;
        error?: string;
      };
      if (!isCurrentView()) return;
      if (res.ok && json.memory) {
        const activeWs = session.workspaces.find((w) => w.id === activeWorkspaceId);
        const mapped = mapDbMemoryToUi(json.memory, activeWs?.name || "Workspace");
        if (json.duplicate) {
          setMemoryNotice(`Duplicate skipped: "${mapped.title}" is already saved.`);
        } else {
          setMemories((prev) => [mapped, ...prev]);
          setMemoryNotice(`Saved "${mapped.title}" (${mapped.embeddingStatus || "pending"}).`);
        }
        return;
      }
      setMemoryNotice(json.error || "Failed to persist memory to Supabase.");
      setDbErrorNotice(json.error || "Failed to persist memory to Supabase.");
      return;
    }

    setMemories((prev) => [
      {
        id: `m-${Date.now()}`,
        category,
        title,
        content,
        source: "User Direct Entry",
        timestamp: "Now",
        ownership: scope === "personal" ? "Personal Workspace" : "Professional Workspace",
        confidence: 1.0,
        confirmationStatus: "confirmed",
        retentionPolicy: "session",
        importance: options?.importance ?? 3,
        embeddingStatus: "lexical_only",
      },
      ...prev,
    ]);
  };

  const handleEditMemory = async (
    id: string,
    patch: {
      title?: string;
      content?: string;
      category?: MemoryRecord["category"];
      importance?: number;
      confirmationStatus?: MemoryRecord["confirmationStatus"];
    }
  ) => {
    if (session.authenticated && activeWorkspaceId) {
      const res = await fetch("/api/memories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          workspaceId: activeWorkspaceId,
          title: patch.title,
          content: patch.content,
          category:
            patch.category && VALID_DB_CATEGORIES.has(patch.category) ? patch.category : undefined,
          importance: patch.importance,
          confirmationStatus: patch.confirmationStatus,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        memory?: DbMemoryRecord;
        error?: string;
      };
      if (!isCurrentView()) return;
      if (res.ok && json.memory) {
        const activeWs = session.workspaces.find((w) => w.id === activeWorkspaceId);
        const mapped = mapDbMemoryToUi(json.memory, activeWs?.name || "Workspace");
        setMemories((prev) => prev.map((m) => (m.id === id ? mapped : m)));
        setMemoryNotice(`Updated "${mapped.title}".`);
      } else {
        setMemoryNotice(json.error || "Unable to update memory record.");
      }
      return;
    }
    setMemories((prev) =>
      prev.map((m) =>
        m.id === id
          ? {
              ...m,
              title: patch.title ?? m.title,
              content: patch.content ?? m.content,
              category: patch.category ?? m.category,
              importance: patch.importance ?? m.importance,
              confirmationStatus: patch.confirmationStatus ?? m.confirmationStatus,
            }
          : m
      )
    );
  };

  const handleSearchMemories = async (query: string, category?: string) => {
    if (!session.authenticated || !activeWorkspaceId) return;
    const activeWs = session.workspaces.find((w) => w.id === activeWorkspaceId);
    const trimmed = query.trim();

    if (!trimmed) {
      const params = new URLSearchParams({ workspaceId: activeWorkspaceId });
      if (category && category !== "all") params.set("category", category);
      const res = await fetch(`/api/memories?${params.toString()}`);
      if (res.ok) {
        const json = (await res.json()) as { memories?: DbMemoryRecord[] };
        if (!isCurrentView()) return;
        setMemories((json.memories ?? []).map((m) => mapDbMemoryToUi(m, activeWs?.name || "Workspace")));
        setMemoryRetrievalMode(null);
      }
      return;
    }

    const res = await fetch("/api/memories/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        query: trimmed,
        category: category && category !== "all" ? category : undefined,
        limit: 12,
      }),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        memories?: DbMemoryRecord[];
        retrievalMode?: RetrievalMode;
        embeddingNotice?: string | null;
      };
      if (!isCurrentView()) return;
      setMemories((json.memories ?? []).map((m) => mapDbMemoryToUi(m, activeWs?.name || "Workspace")));
      setMemoryRetrievalMode(json.retrievalMode ?? null);
      if (json.embeddingNotice) setMemoryNotice(json.embeddingNotice);
    }
  };

  const handleResolveProposal = async (proposalId: string, action: "approve" | "reject") => {
    if (!session.authenticated || !activeWorkspaceId) return;
    const res = await fetch("/api/memories/proposals", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: proposalId, workspaceId: activeWorkspaceId, action }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      memory?: DbMemoryRecord | null;
      error?: string;
    };
    if (!isCurrentView()) return;
    if (res.ok) {
      setMemoryProposals((prev) => prev.filter((p) => p.id !== proposalId));
      if (action === "approve" && json.memory) {
        const activeWs = session.workspaces.find((w) => w.id === activeWorkspaceId);
        const mapped = mapDbMemoryToUi(json.memory, activeWs?.name || "Workspace");
        setMemories((prev) => [mapped, ...prev]);
        setMemoryNotice(`Approved & saved "${mapped.title}" (${mapped.embeddingStatus || "indexed"}).`);
      } else {
        setMemoryNotice("Suggested memory rejected.");
      }
    } else {
      setMemoryNotice(json.error || "Unable to resolve memory proposal.");
    }
  };

  const handleReindexMemories = async () => {
    if (!session.authenticated || !activeWorkspaceId) return;
    const res = await fetch("/api/memories/reindex", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId: activeWorkspaceId, limit: 10 }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      attempted?: number;
      indexedCount?: number;
      failedCount?: number;
      error?: string;
    };
    if (!isCurrentView()) return;
    if (res.ok) {
      setMemoryNotice(
        `Reindex complete: ${json.indexedCount ?? 0} indexed, ${json.failedCount ?? 0} failed (of ${json.attempted ?? 0}).`
      );
      await handleSearchMemories("", "all");
    } else {
      setMemoryNotice(json.error || "Reindex could not run.");
    }
  };

  const handleToggleMemoryConsent = async (granted: boolean, evolution = false) => {
    if (!session.authenticated || !activeWorkspaceId) return;
    try {
      const res = await fetch("/api/consents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: activeWorkspaceId,
          consentScope: evolution ? "evolution_learning" : "memory_learning",
          granted,
        }),
      });
      if (!res.ok) throw new Error();
      const state = await fetch("/api/consents?workspaceId=" + activeWorkspaceId);
      if (!state.ok) throw new Error();
      const effective = await state.json();
      if (!isCurrentView()) return;
      setMemoryLearningConsent(effective.memory === true);
      setEvolutionConsent(effective.evolution === true);
      setMemoryNotice("Consent settings refreshed.");
    } catch {
      if (!isCurrentView()) return;
      setMemoryNotice("Unable to confirm consent. Refresh and check before continuing.");
    }
  };

  const handleDeleteMemory = async (id: string) => {
    const item = memories.find((m) => m.id === id);
    if (!item) return;
    if (session.authenticated && (!activeWorkspaceId || !item.updatedAt)) {
      setMemoryNotice("Refresh the workspace before deleting this memory.");
      return;
    }
    if (!window.confirm("Permanently delete this memory? Chat history will remain.\n\n" + item.title)) return;
    if (session.authenticated && activeWorkspaceId) {
      const res = await fetch(
        `/api/memories?id=${encodeURIComponent(id)}&workspaceId=${encodeURIComponent(activeWorkspaceId)}`,
        { method: "DELETE", headers: { "If-Match": `"${item.updatedAt}"` } }
      );
      if (!isCurrentView()) return;
      if (res.ok) {
        setMemories((prev) => prev.filter((m) => m.id !== id));
        setMemoryNotice("Memory and vector removed; original conversation messages stay intact.");
      } else {
        setMemoryNotice(res.status === 412 || res.status === 428
          ? "Memory changed or unavailable. Refresh the page and review it before deleting."
          : "Unable to delete memory record.");
      }
      return;
    }
    setMemories((prev) => prev.filter((m) => m.id !== id));
  };

  const handleUpdatePersonality = async (patch: Partial<PersonalityConfig>) => {
    const next = { ...personality, ...patch };
    setPersonality(next);
    if (patch.preferred_language) setLanguage(patch.preferred_language);
    if (!session.authenticated) return;

    const res = await fetch("/api/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const json = (await res.json().catch(() => ({}))) as {
      error?: string;
      phase7PrefsPending?: boolean;
    };
    if (!isCurrentView()) return;
    if (!res.ok) {
      setDnaNotice(json.error || "Unable to update personality settings.");
    } else if (json.phase7PrefsPending) {
      setDnaNotice("Saved core settings; apply migration 0008 for extended personality columns.");
    } else {
      setDnaNotice("Personality & adaptive boundaries saved.");
    }
  };

  const handleSubmitFeedback = async (
    messageId: string,
    eventType: "helpful" | "unhelpful" | "user_correction",
    signalSummary: string,
    suggestedChange?: string
  ) => {
    if (!session.authenticated || !activeWorkspaceId) return;
    const res = await fetch("/api/experience", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        conversationId: activeConversationId,
        messageId,
        eventType,
        signalSummary: signalSummary || `User marked response ${eventType}.`,
        suggestedChange,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      duplicate?: boolean;
      generatedProposal?: DbEvolutionProposal | null;
      error?: string;
    };
    if (!isCurrentView()) return;
    if (res.ok) {
      if (json.generatedProposal) {
        setEvolutionProposals((prev) => [
          json.generatedProposal!,
          ...prev.filter((p) => p.id !== json.generatedProposal!.id),
        ]);
        setMemoryNotice(
          `Feedback recorded & improvement proposal queued: "${json.generatedProposal.title}" (review in Intelligence).`
        );
      } else {
        setMemoryNotice(
          json.duplicate ? "Feedback already recorded for this message." : "Feedback recorded."
        );
      }
    } else {
      setMemoryNotice(json.error || "Could not record feedback right now.");
    }
  };

  const handleResolveEvolution = async (
    id: string,
    action: "approve_apply" | "reject" | "rollback",
    reason?: string
  ) => {
    if (!session.authenticated || !activeWorkspaceId) return;
    const res = await fetch("/api/evolution", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, workspaceId: activeWorkspaceId, action, reason }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      proposal?: DbEvolutionProposal;
      error?: string;
    };
    if (!isCurrentView()) return;
    if (res.ok && json.proposal) {
      setEvolutionProposals((prev) => prev.map((p) => (p.id === id ? json.proposal! : p)));
      setDnaNotice(
        action === "approve_apply"
          ? `Activated ${json.proposal.version_tag}.`
          : action === "rollback"
            ? `Rolled back ${json.proposal.version_tag} to previous preferences.`
            : `Rejected ${json.proposal.version_tag}.`
      );
      const prefRes = await fetch("/api/preferences");
      if (prefRes.ok) {
        const pj = (await prefRes.json()) as { preferences?: Partial<PersonalityConfig> };
        if (!isCurrentView()) return;
        if (pj.preferences) {
          setPersonality(extractDefaultPersonalityConfig(pj.preferences));
          if (pj.preferences.preferred_language) setLanguage(pj.preferences.preferred_language);
        }
      }
    } else {
      setDnaNotice(json.error || "Unable to update evolution proposal.");
    }
  };

  const handleRunEvaluation = async () => {
    if (!session.authenticated || !activeWorkspaceId) return;
    const res = await fetch("/api/evolution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "record_evaluation", workspaceId: activeWorkspaceId }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      report?: EvaluationComparisonReport;
      saved?: boolean;
    };
    if (!isCurrentView()) return;
    if (res.ok && json.report) {
      setEvalReport(json.report);
      setDnaNotice(
        `Evaluation complete: Baseline ${(json.report.baselineScore * 100).toFixed(0)}% -> DNA ${(json.report.postChangeScore * 100).toFixed(0)}%${json.saved ? " (saved)" : ""}.`
      );
    }
  };

  const handleUpdateLanguage = async (nextLang: LanguageMode) => {
    setLanguage(nextLang);
    if (session.authenticated) {
      await fetch("/api/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferred_language: nextLang }),
      });
    }
  };

  const handleUpdateAutonomy = async (level: AutonomyLevel) => {
    setAutonomyLevel(level);
    if (session.authenticated) {
      await fetch("/api/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autonomy_level: level }),
      });
    }
  };

  const handleCreateWorkspace = async (name: string, type: "personal" | "professional") => {
    const res = await fetch("/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, type }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      return { ok: false, error: err.error || "Failed to create workspace." };
    }
    const json = (await res.json()) as { workspace?: DbWorkspaceSummary };
    if (json.workspace) {
      setSession((prev) => ({
        ...prev,
        workspaces: [...prev.workspaces, json.workspace!],
      }));
      setDbErrorNotice(null);
      selectWorkspaceCleanly(json.workspace.id, json.workspace.type);
    }
    return { ok: true };
  };

  return (
    <main className="relative bg-white min-h-[100dvh] w-full overflow-hidden flex items-center justify-center">

      {/* 2. Centered Living AI Intelligence Core (Only visible element on default homepage) */}
      <div className="relative z-10 flex items-center justify-center">
        <LivingCore
          state={coreState}
          expanded={workspaceOpen}
          onSingleActivate={handleSingleCoreActivate}
          onDoubleActivate={() => {
            setMicConsentOpen(false);
            setWorkspaceOpen(true);
          }}
        />
      </div>

      {/* Explicit Consent-First Microphone Dialog (Native <dialog> modal) */}
      <dialog
        ref={consentDialogRef}
        aria-labelledby="mic-consent-title"
        {...({ closedby: "any" } as Record<string, string>)}
        className="p-4 m-auto max-w-sm w-full"
      >
        {micConsentOpen && (
          <div className="glass-surface rounded-2xl p-5 space-y-3 text-center shadow-xl">
            <h1 id="mic-consent-title" className="text-sm font-semibold text-[#111]">
              Enable Voice Interaction?
            </h1>
            <p className="text-xs text-[#404040] leading-relaxed">
              JABZEN never activates your microphone without explicit permission.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                autoFocus
                onClick={handleGrantMic}
                className="rounded-xl bg-[#111] hover:bg-neutral-800 px-4 py-2 text-xs font-medium text-white transition-colors"
              >
                Allow Voice
              </button>
              <button
                type="button"
                onClick={() => {
                  setMicConsentOpen(false);
                  setWorkspaceOpen(true);
                }}
                className="rounded-xl border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-[#111] hover:bg-[#ECECEC] transition-colors"
              >
                Open Workspace
              </button>
            </div>
          </div>
        )}
      </dialog>

      {/* Progressive Workspace (Hidden until Double Click) */}
      <JabzenWorkspace
        key={`${session.userId ?? "guest"}:${activeWorkspaceId ?? "none"}`}
        open={workspaceOpen}
        coreState={coreState}
        scope={scope}
        setScope={handleScopeChange}
        language={language}
        setLanguage={handleUpdateLanguage}
        autonomyLevel={autonomyLevel}
        setAutonomyLevel={handleUpdateAutonomy}
        activePanel={activePanel}
        setActivePanel={setActivePanel}
        messages={messages}
        isSending={isSending}
        onSendMessage={handleSendMessage}
        onStopStreaming={handleStopStreaming}
        onRetryMessage={handleRetryMessage}
        conversations={conversations}
        activeConversationId={activeConversationId}
        conversationSearch={conversationSearch}
        onNewConversation={handleNewConversation}
        onSelectConversation={handleSelectConversation}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        onSearchConversations={handleSearchConversations}
        onRequestVoice={handleSingleCoreActivate}
        onReturnToCore={() => setWorkspaceOpen(false)}
        memories={memories}
        memoryProposals={memoryProposals}
        memoryRetrievalMode={memoryRetrievalMode}
        embeddingConfig={embeddingConfig}
        memoryLearningConsent={memoryLearningConsent}
        evolutionConsent={evolutionConsent}
        memoryNotice={memoryNotice}
        onDismissMemoryNotice={() => setMemoryNotice(null)}
        onAddMemory={handleAddMemory}
        onEditMemory={handleEditMemory}
        onSearchMemories={handleSearchMemories}
        onResolveProposal={handleResolveProposal}
        onReindexMemories={handleReindexMemories}
        onToggleMemoryConsent={handleToggleMemoryConsent}
        onDeleteMemory={handleDeleteMemory}
        voiceNotice={voiceNotice}
        aiConfigured={aiConfigured}
        aiProviderStatus={aiProviderStatus}
        aiModel={aiModel}
        databaseSchemaReady={databaseSchemaReady}
        session={session}
        activeWorkspaceId={activeWorkspaceId}
        onSelectWorkspace={(id) => {
          const found = session.workspaces.find((w) => w.id === id);
          selectWorkspaceCleanly(id, found?.type);
        }}
        onCreateWorkspace={handleCreateWorkspace}
        onRefreshSession={refreshSessionAndHealth}
        personality={personality}
        constitutionSummary={constitutionSummary}
        capabilities={capabilities}
        evolutionProposals={evolutionProposals}
        evalReport={evalReport}
        dnaNotice={dnaNotice}
        onDismissDnaNotice={() => setDnaNotice(null)}
        onUpdatePersonality={handleUpdatePersonality}
        onSubmitFeedback={handleSubmitFeedback}
        onResolveEvolution={handleResolveEvolution}
        onRunEvaluation={handleRunEvaluation}
        auditLogs={auditLogs}
        dbErrorNotice={dbErrorNotice}
      />
    </main>
  );
}
