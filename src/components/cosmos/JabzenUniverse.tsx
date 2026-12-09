"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { GalaxyCanvas } from "@/components/cosmos/GalaxyCanvas";
import { LivingCore } from "@/components/cosmos/LivingCore";
import { JabzenWorkspace } from "@/components/workspace/JabzenWorkspace";
import { INITIAL_MEMORIES } from "@/lib/workspace-data";
import type { AiAvailabilityStatus } from "@/lib/ai/types";
import type {
  DbAuditLogRecord,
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
  "conversation",
  "project",
  "task",
  "goal",
  "routine",
  "relationship",
  "decision",
  "feedback",
  "confirmed_fact",
  "unconfirmed_info",
]);

function mapDbMemoryToUi(row: DbMemoryRecord, workspaceName: string): MemoryRecord {
  return {
    id: row.id,
    category: (VALID_DB_CATEGORIES.has(row.category)
      ? row.category
      : "professional") as MemoryRecord["category"],
    title: row.title,
    content: row.content,
    source: row.source,
    timestamp: new Date(row.created_at).toLocaleDateString(),
    ownership: workspaceName,
    confidence: Number(row.confidence ?? 1),
    confirmationStatus: row.confirmation_status === "confirmed" ? "confirmed" : "ai_inferred",
    retentionPolicy: row.retention_policy === "session" ? "session" : "persistent",
  };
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
  const [memories, setMemories] = useState<MemoryRecord[]>(INITIAL_MEMORIES);
  const [auditLogs, setAuditLogs] = useState<DbAuditLogRecord[]>([]);
  const [dbErrorNotice, setDbErrorNotice] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatTurn[]>([]);

  const recognitionRef = useRef<SpeechRecLike | null>(null);
  const consentDialogRef = useRef<HTMLDialogElement | null>(null);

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

  const refreshSessionAndHealth = useCallback(async () => {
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
      setAiConfigured(Boolean(healthData?.connections?.aiProviderConfigured));
      setAiProviderStatus(healthData?.connections?.aiProviderStatus ?? null);
      setAiModel(healthData?.connections?.aiModel ?? null);
      setDatabaseSchemaReady(healthData?.connections?.databaseSchemaReady ?? null);

      const sessionData = (await sessionRes.json()) as SessionStatus;
      setSession(sessionData);

      if (sessionData.authenticated && sessionData.workspaces.length > 0) {
        setActiveWorkspaceId((prev) => {
          if (prev && sessionData.workspaces.some((w) => w.id === prev)) return prev;
          const preferred =
            sessionData.workspaces.find((w) => w.type === scope) ||
            sessionData.workspaces[0];
          return preferred.id;
        });
      } else {
        setActiveWorkspaceId(null);
      }
    } catch {
      setAiConfigured(false);
    }
  }, [scope]);

  // Check health and auth session when workspace opens
  useEffect(() => {
    if (!workspaceOpen) return;
    void refreshSessionAndHealth();
  }, [workspaceOpen, refreshSessionAndHealth]);

  // Switch active workspace automatically when scope changes if signed in
  const handleScopeChange = useCallback(
    (nextScope: WorkspaceScope) => {
      setScope(nextScope);
      if (session.authenticated && session.workspaces.length > 0) {
        const match = session.workspaces.find((w) => w.type === nextScope);
        if (match) {
          setActiveWorkspaceId(match.id);
        }
      }
    },
    [session.authenticated, session.workspaces]
  );

  // Load workspace memories, preferences, and audit logs from Supabase when authenticated
  useEffect(() => {
    if (!workspaceOpen || !session.authenticated || !activeWorkspaceId) {
      if (!session.authenticated) {
        setMemories(INITIAL_MEMORIES);
        setAuditLogs([]);
      }
      return;
    }

    const activeWs = session.workspaces.find((w) => w.id === activeWorkspaceId);
    const wsLabel = activeWs ? activeWs.name : "Workspace";

    let cancelled = false;
    const loadWorkspaceData = async () => {
      setDbErrorNotice(null);
      try {
        const [memRes, prefRes, auditRes] = await Promise.all([
          fetch(`/api/memories?workspaceId=${encodeURIComponent(activeWorkspaceId)}`),
          fetch("/api/preferences"),
          fetch(`/api/audit?workspaceId=${encodeURIComponent(activeWorkspaceId)}`),
        ]);

        if (cancelled) return;

        if (memRes.ok) {
          const memJson = (await memRes.json()) as { memories?: DbMemoryRecord[] };
          setMemories((memJson.memories ?? []).map((m) => mapDbMemoryToUi(m, wsLabel)));
        }
        if (prefRes.ok) {
          const prefJson = (await prefRes.json()) as {
            preferences?: {
              preferred_language?: LanguageMode;
              autonomy_level?: AutonomyLevel;
              voice_enabled?: boolean;
            };
          };
          if (prefJson.preferences?.preferred_language) {
            setLanguage(prefJson.preferences.preferred_language);
          }
          if (prefJson.preferences?.autonomy_level) {
            setAutonomyLevel(prefJson.preferences.autonomy_level);
          }
          if (typeof prefJson.preferences?.voice_enabled === "boolean") {
            setMicGranted(prefJson.preferences.voice_enabled);
          }
        }
        if (auditRes.ok) {
          const auditJson = (await auditRes.json()) as { auditLogs?: DbAuditLogRecord[] };
          setAuditLogs(auditJson.auditLogs ?? []);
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
  }, [workspaceOpen, session.authenticated, session.workspaces, activeWorkspaceId]);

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

  const handleSendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isSending) return;

      const historyPayload = messages
        .filter((turn) => turn.timestamp !== "System Notice" && turn.timestamp !== "Network Error")
        .slice(-10)
        .map((turn) => ({ role: turn.role, content: turn.content }));

      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: "user", content: trimmed, timestamp: "Now" },
      ]);
      setIsSending(true);
      setCoreState("thinking");

      try {
        const response = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: trimmed,
            scope,
            language,
            history: historyPayload,
          }),
        });
        const data = (await response.json()) as {
          configured?: boolean;
          code?: string;
          reply?: string;
          provider?: string;
          model?: string;
          truncated?: boolean;
          message?: string;
          error?: string;
        };

        setAiConfigured(Boolean(data.configured));
        if (response.ok) {
          setAiProviderStatus("available");
          if (data.model) setAiModel(data.model);
        } else if (response.status === 429) {
          setAiProviderStatus("quota_exceeded");
        } else if (data.code === "configuration_required") {
          setAiProviderStatus("not_configured");
        } else if (response.status >= 500) {
          setAiProviderStatus("degraded");
        }

        const contentText = data.reply
          ? data.truncated
            ? `${data.reply}\n\n[Output limit reached — ask me to continue if needed.]`
            : data.reply
          : data.message || data.error || `Server responded with HTTP ${response.status}.`;

        setMessages((prev) => [
          ...prev,
          {
            id: `sys-${Date.now()}`,
            role: "assistant",
            content: contentText,
            timestamp:
              data.reply && data.provider
                ? `${data.provider}${data.model ? ` · ${data.model}` : ""}`
                : "System Notice",
          },
        ]);
        setCoreState(response.ok ? "completed" : "attention");
      } catch {
        setAiProviderStatus("unreachable");
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: "assistant",
            content: "Unable to reach /api/ai/chat. Check that the local server is running.",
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
        }, 1600);
      }
    },
    [scope, language, isSending, messages]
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

  const handleAddMemory = async (
    title: string,
    content: string,
    category: MemoryRecord["category"]
  ) => {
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
          visibility: "private",
          retentionPolicy: "persistent",
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { memory?: DbMemoryRecord };
        if (json.memory) {
          const activeWs = session.workspaces.find((w) => w.id === activeWorkspaceId);
          setMemories((prev) => [
            mapDbMemoryToUi(json.memory!, activeWs?.name || "Workspace"),
            ...prev,
          ]);
          return;
        }
      }
      setDbErrorNotice("Failed to persist memory to Supabase.");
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
      },
      ...prev,
    ]);
  };

  const handleDeleteMemory = async (id: string) => {
    if (session.authenticated && activeWorkspaceId) {
      const res = await fetch(
        `/api/memories?id=${encodeURIComponent(id)}&workspaceId=${encodeURIComponent(activeWorkspaceId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setMemories((prev) => prev.filter((m) => m.id !== id));
      } else {
        setDbErrorNotice("Unable to delete memory record.");
      }
      return;
    }
    setMemories((prev) => prev.filter((m) => m.id !== id));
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
      setActiveWorkspaceId(json.workspace.id);
      setScope(json.workspace.type);
    }
    return { ok: true };
  };

  return (
    <main className="relative min-h-screen w-full overflow-hidden flex items-center justify-center">
      {/* 1. Infinite Cosmic Galaxy Background */}
      <GalaxyCanvas dimmed={workspaceOpen} />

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
          <div className="glass-surface rounded-2xl p-5 space-y-3 text-center">
            <h1 id="mic-consent-title" className="text-sm font-medium text-slate-100">
              Enable Voice Interaction?
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              JABZEN never activates your microphone without explicit permission.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                autoFocus
                onClick={handleGrantMic}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-1.5 text-xs font-medium text-white transition-colors"
              >
                Allow Voice
              </button>
              <button
                type="button"
                onClick={() => {
                  setMicConsentOpen(false);
                  setWorkspaceOpen(true);
                }}
                className="rounded-xl border border-slate-700 px-4 py-1.5 text-xs text-slate-300 hover:border-slate-600 transition-colors"
              >
                Open Workspace
              </button>
            </div>
          </div>
        )}
      </dialog>

      {/* Progressive Workspace (Hidden until Double Click) */}
      <JabzenWorkspace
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
        onRequestVoice={handleSingleCoreActivate}
        onReturnToCore={() => setWorkspaceOpen(false)}
        memories={memories}
        onAddMemory={handleAddMemory}
        onDeleteMemory={handleDeleteMemory}
        voiceNotice={voiceNotice}
        aiConfigured={aiConfigured}
        aiProviderStatus={aiProviderStatus}
        aiModel={aiModel}
        databaseSchemaReady={databaseSchemaReady}
        session={session}
        activeWorkspaceId={activeWorkspaceId}
        onSelectWorkspace={setActiveWorkspaceId}
        onCreateWorkspace={handleCreateWorkspace}
        onRefreshSession={refreshSessionAndHealth}
        auditLogs={auditLogs}
        dbErrorNotice={dbErrorNotice}
      />
    </main>
  );
}
