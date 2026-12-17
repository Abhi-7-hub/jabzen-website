"use client";

import { AppShortcuts } from "./AppShortcuts";
import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  BrainCircuit,
  Building2,
  Check,
  Copy,
  Download,
  ExternalLink,
  History,
  Layers,
  Lock,
  LogOut,
  Mic,
  MicOff,
  Minimize2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import { JabzenLogo } from "@/components/brand/JabzenLogo";
import { MarkdownMessage } from "@/components/workspace/MarkdownMessage";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { PORTFOLIO_DATA } from "@/lib/workspace-data";
import type { AiAvailabilityStatus } from "@/lib/ai/types";
import type { RetrievalMode } from "@/lib/ai/memory-retrieval";
import type { CapabilityDescriptor } from "@/lib/capabilities/registry";
import type { PersonalityConfig } from "@/lib/dna/types";
import type { EvaluationComparisonReport } from "@/lib/evolution/evaluator";
import type {
  DbAuditLogRecord,
  DbConversation,
  DbEvolutionProposal,
  DbMemoryProposal,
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

interface JabzenWorkspaceProps {
  open: boolean;
  coreState: CoreActivityState;
  scope: WorkspaceScope;
  setScope: (s: WorkspaceScope) => void;
  language: LanguageMode;
  setLanguage: (l: LanguageMode) => void;
  autonomyLevel: AutonomyLevel;
  setAutonomyLevel: (lvl: AutonomyLevel) => void;
  activePanel: WorkspacePanelId;
  setActivePanel: (p: WorkspacePanelId) => void;
  messages: ChatTurn[];
  isSending: boolean;
  onSendMessage: (text: string) => void;
  onStopStreaming: () => void;
  onRetryMessage: (assistantMsgId: string) => void;
  conversations: DbConversation[];
  activeConversationId: string | null;
  conversationSearch: string;
  onNewConversation: () => void;
  onSelectConversation: (convId: string) => void;
  onRenameConversation: (convId: string, title: string) => Promise<void>;
  onDeleteConversation: (convId: string) => Promise<void>;
  onSearchConversations: (q: string) => void;
  onRequestVoice: () => void;
  onReturnToCore: () => void;
  memories: MemoryRecord[];
  memoryProposals: DbMemoryProposal[];
  memoryRetrievalMode: RetrievalMode | null;
  embeddingConfig: { configured: boolean; provider: string; model: string | null } | null;
  evolutionConsent: boolean;
  memoryLearningConsent: boolean;
  memoryNotice: string | null;
  onDismissMemoryNotice: () => void;
  onAddMemory: (
    title: string,
    content: string,
    category: MemoryRecord["category"],
    options?: {
      importance?: number;
      visibility?: MemoryRecord["visibility"];
      retentionPolicy?: MemoryRecord["retentionPolicy"];
    }
  ) => void;
  onEditMemory: (
    id: string,
    patch: {
      title?: string;
      content?: string;
      category?: MemoryRecord["category"];
      importance?: number;
      confirmationStatus?: MemoryRecord["confirmationStatus"];
    }
  ) => Promise<void>;
  onSearchMemories: (query: string, category?: string) => Promise<void>;
  onResolveProposal: (proposalId: string, action: "approve" | "reject") => Promise<void>;
  onReindexMemories: () => Promise<void>;
  onToggleMemoryConsent: (granted: boolean, evolution?: boolean) => Promise<void>;
  onDeleteMemory: (id: string) => void;
  voiceNotice: string | null;
  aiConfigured: boolean | null;
  aiProviderStatus: AiAvailabilityStatus | null;
  aiModel: string | null;
  databaseSchemaReady: boolean | null;
  session: SessionStatus;
  activeWorkspaceId: string | null;
  onSelectWorkspace: (id: string) => void;
  onCreateWorkspace: (
    name: string,
    type: "personal" | "professional"
  ) => Promise<{ ok: boolean; error?: string }>;
  onRefreshSession: () => Promise<void>;
  personality: PersonalityConfig;
  constitutionSummary: { version: string; valid: boolean; integrityHash: string } | null;
  capabilities: CapabilityDescriptor[];
  evolutionProposals: DbEvolutionProposal[];
  evalReport: EvaluationComparisonReport | null;
  dnaNotice: string | null;
  onDismissDnaNotice: () => void;
  onUpdatePersonality: (patch: Partial<PersonalityConfig>) => Promise<void>;
  onSubmitFeedback: (
    messageId: string,
    eventType: "helpful" | "unhelpful" | "user_correction",
    signalSummary: string,
    suggestedChange?: string
  ) => Promise<void>;
  onResolveEvolution: (
    id: string,
    action: "approve_apply" | "reject" | "rollback",
    reason?: string
  ) => Promise<void>;
  onRunEvaluation: () => Promise<void>;
  auditLogs: DbAuditLogRecord[];
  dbErrorNotice: string | null;
}

const PHASE_4_PANELS: { id: WorkspacePanelId; label: string; tag?: string }[] = [
  { id: "conversation", label: "Conversation" },
  { id: "projects", label: "Portfolio (IGPL)", tag: "Preserved Data" },
  { id: "memory", label: "AI Memory", tag: "Semantic" },
  { id: "dna", label: "Intelligence", tag: "DNA v1" },
  { id: "settings", label: "Account & Security" },
  { id: "tasks", label: "Tasks & Approvals", tag: "Phase 8" },
  { id: "reports", label: "Reports", tag: "Phase 8+" },
];

const MEMORY_CATEGORIES: { value: MemoryRecord["category"]; label: string }[] = [
  { value: "preference", label: "Preference" },
  { value: "communication", label: "Communication Style" },
  { value: "professional", label: "Professional Knowledge" },
  { value: "project", label: "Project Context" },
  { value: "goal", label: "Goal / Priority" },
  { value: "decision", label: "Decision" },
  { value: "workflow", label: "Workflow / SOP" },
  { value: "team", label: "Team Responsibility" },
  { value: "behavioural", label: "Behavioural Pattern" },
  { value: "personal", label: "Personal" },
  { value: "confirmed_fact", label: "Confirmed Fact" },
  { value: "routine", label: "Routine" },
  { value: "relationship", label: "Relationship" },
  { value: "feedback", label: "Feedback" },
];

export function JabzenWorkspace({
  open,
  coreState,
  scope,
  setScope,
  language,
  setLanguage,
  autonomyLevel,
  setAutonomyLevel,
  activePanel,
  setActivePanel,
  messages,
  isSending,
  onSendMessage,
  onStopStreaming,
  onRetryMessage,
  conversations,
  activeConversationId,
  conversationSearch,
  onNewConversation,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  onSearchConversations,
  onRequestVoice,
  onReturnToCore,
  memories,
  memoryProposals,
  memoryRetrievalMode,
  embeddingConfig,
  evolutionConsent,
  memoryLearningConsent,
  memoryNotice,
  onDismissMemoryNotice,
  onAddMemory,
  onEditMemory,
  onSearchMemories,
  onResolveProposal,
  onReindexMemories,
  onToggleMemoryConsent,
  onDeleteMemory,
  voiceNotice,
  aiConfigured,
  aiProviderStatus,
  aiModel,
  databaseSchemaReady,
  session,
  activeWorkspaceId,
  onSelectWorkspace,
  onCreateWorkspace,
  onRefreshSession,
  personality,
  constitutionSummary,
  capabilities,
  evolutionProposals,
  evalReport,
  dnaNotice,
  onDismissDnaNotice,
  onUpdatePersonality,
  onSubmitFeedback,
  onResolveEvolution,
  onRunEvaluation,
  auditLogs,
  dbErrorNotice,
}: JabzenWorkspaceProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [input, setInput] = useState("");
  const [moduleTrayOpen, setModuleTrayOpen] = useState(false);
  const [memTitle, setMemTitle] = useState("");
  const [memContent, setMemContent] = useState("");
  const [memCat, setMemCat] = useState<MemoryRecord["category"]>("preference");
  const [memImportance, setMemImportance] = useState<number>(3);
  const [memVisibility, setMemVisibility] = useState<MemoryRecord["visibility"]>("private");
  const [memRetention, setMemRetention] = useState<MemoryRecord["retentionPolicy"]>("persistent");
  const [memSearch, setMemSearch] = useState("");
  const [memFilterCat, setMemFilterCat] = useState<string>("all");
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editMemTitle, setEditMemTitle] = useState("");
  const [editMemContent, setEditMemContent] = useState("");
  const [editMemCat, setEditMemCat] = useState<MemoryRecord["category"]>("preference");
  const [editMemImportance, setEditMemImportance] = useState<number>(3);

  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authMode, setAuthMode] = useState<"magic" | "password">("magic");
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [googleAvailable, setGoogleAvailable] = useState(false);

  useEffect(() => {
    const origin = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!open || activePanel !== "settings" || session.authenticated || !origin || !key) return;
    const controller = new AbortController();
    void fetch(origin + "/auth/v1/settings", {
      headers: { apikey: key },
      credentials: "omit",
      redirect: "error",
      signal: controller.signal,
    }).then(async (res) => {
      const settings = res.ok ? await res.json() : null;
      if (!controller.signal.aborted) setGoogleAvailable(settings?.external?.google === true);
    }).catch(() => {
      if (!controller.signal.aborted) setGoogleAvailable(false);
    });
    return () => controller.abort();
  }, [open, activePanel, session.authenticated]);

  const [newWsName, setNewWsName] = useState("");
  const [newWsType, setNewWsType] = useState<"personal" | "professional">("professional");
  const [wsNotice, setWsNotice] = useState<string | null>(null);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [copiedTurnId, setCopiedTurnId] = useState<string | null>(null);
  const [correctingTurnId, setCorrectingTurnId] = useState<string | null>(null);
  const [correctionDraft, setCorrectionDraft] = useState("");
  const [linkFailed, setLinkFailed] = useState(false);
  useEffect(() => {
    const url = new URL(window.location.href);
    const fragment = new URLSearchParams(url.hash.slice(1));
    if (fragment.get("error_code") === "otp_expired" || url.searchParams.has("authError") || url.searchParams.has("error_code")) {
      setLinkFailed(true);
      setAuthNotice("Invalid or expired sign-in link. Request a new link and open it once in this browser.");
    }
  }, []);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const lastTurnContent = messages.at(-1)?.content || "";

  useEffect(() => {
    if (messages.length > 0 && isNearBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({
        behavior: isSending ? "auto" : "smooth",
        block: "end",
      });
    }
  }, [messages.length, lastTurnContent, isSending]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onReturnToCore();
    };

    dialog.addEventListener("close", handleClose);

    // Fallback light-dismiss when closedby="any" is unsupported (e.g. Safari)
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const card = dialog.firstElementChild;
      if (!card) return false;
      const r = card.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!("closedBy" in HTMLDialogElement.prototype) && pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);

    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [onReturnToCore]);

  const currentPanelMeta = PHASE_4_PANELS.find((p) => p.id === activePanel);
  const igpl = PORTFOLIO_DATA.featuredCaseStudy;
  const brands = PORTFOLIO_DATA.brandsAndCollaborations;
  const activeWorkspace = session.workspaces.find((w) => w.id === activeWorkspaceId) || null;

  const exportMemories = () => {
    const blob = new Blob([JSON.stringify(memories, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "jabzen-memory-export.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setAuthNotice("Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local first.");
      return;
    }

    setAuthBusy(true);
    setAuthNotice(null);
    try {
      if (authMode === "magic") {
        const { error } = await supabase.auth.signInWithOtp({
          email: authEmail.trim(),
          options: {
            shouldCreateUser: false,
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (error) {
          setAuthNotice(error.message);
        } else {
          setLinkFailed(false);
          setAuthNotice("Open the newest link once in this browser. Earlier links may have expired.");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: authEmail.trim(),
          password: authPassword,
        });
        if (error) {
          setAuthNotice(error.message);
        } else {
          setAuthPassword("");
          await onRefreshSession();
          setAuthNotice("Signed in securely.");
        }
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogle = async () => {
    const client = createSupabaseBrowserClient();
    if (!client || !googleAvailable || authBusy) return;
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      const { error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + "/auth/callback" },
      });
      if (error) throw error;
    } catch {
      setAuthNotice("Google sign-in could not start. Try a magic link or sign in with your password.");
      setAuthBusy(false);
    }
  };

  const handleSignUp = async () => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setAuthNotice("Configure Supabase environment keys in .env.local first.");
      return;
    }
    if (!authEmail.trim() || authPassword.length < 8) {
      setAuthNotice("Enter a valid email and an 8+ character password to create an account.");
      return;
    }

    setAuthBusy(true);
    setAuthNotice(null);
    try {
      const { error } = await supabase.auth.signUp({
        email: authEmail.trim(),
        password: authPassword,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setAuthNotice(error.message);
      } else {
        setAuthPassword("");
        await onRefreshSession();
        setAuthNotice("Account created. Verify email if confirmation is enabled in Supabase Auth.");
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        await supabase.auth.signOut();
      }
      await fetch("/api/auth/signout", { method: "POST" });
      await onRefreshSession();
      setAuthNotice("Signed out.");
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="workspace-title"
      {...({ closedby: "any" } as Record<string, string>)}
      className="workspace-dialog w-full max-w-4xl p-3 sm:p-6 m-auto"
    >
      {open && (
      <div className="glass-surface w-full h-[88dvh] max-h-[800px] rounded-3xl flex flex-col overflow-hidden shadow-2xl text-[#111]">
        {/* Minimal Workspace Top Bar */}
        <header className="px-3 sm:px-6 min-h-14 py-2 flex-wrap border-b border-neutral-200 bg-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <h1 id="workspace-title"><JabzenLogo size={32} /></h1>
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-[#ECECEC] px-2.5 py-0.5 font-mono text-[10px] text-[#404040] uppercase">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  coreState === "error"
                    ? "bg-red-600"
                    : coreState === "completed"
                      ? "bg-emerald-600"
                      : coreState === "attention"
                        ? "bg-amber-600"
                        : "bg-[#111]"
                }`}
              />
              {coreState}
            </span>
            <button
              type="button"
              onClick={() => setActivePanel("settings")}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-[#FAFAFA] px-2.5 py-1 font-mono text-[10px] text-[#404040] hover:border-neutral-400 hover:text-[#111] transition-colors"
              title="Account & Tenant Security"
            >
              <ShieldCheck
                className={`h-3 w-3 ${
                  session.authenticated
                    ? "text-emerald-700"
                    : session.supabaseConfigured
                      ? "text-amber-700"
                      : "text-[#636363]"
                }`}
              />
              <span className="truncate max-w-[100px] sm:max-w-[140px]">
                {session.authenticated
                  ? activeWorkspace?.name || session.email || "Signed In"
                  : session.supabaseConfigured
                    ? "Sign In"
                    : "Local Shell"}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div className="flex rounded-full border border-neutral-200 bg-[#ECECEC] p-0.5 text-[10px] sm:text-[11px]">
              <button
                type="button"
                onClick={() => setScope("personal")}
                className={`rounded-full px-2.5 py-1 transition-colors ${
                  scope === "personal"
                    ? "bg-[#111] text-white font-medium"
                    : "text-[#404040] hover:text-[#111]"
                }`}
              >
                Personal
              </button>
              <button
                type="button"
                onClick={() => setScope("professional")}
                className={`rounded-full px-2.5 py-1 transition-colors ${
                  scope === "professional"
                    ? "bg-[#111] text-white font-medium"
                    : "text-[#404040] hover:text-[#111]"
                }`}
              >
                Professional
              </button>
            </div>

            <button
              type="button"
              onClick={() => setModuleTrayOpen((v) => !v)}
              aria-expanded={moduleTrayOpen}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3 max-[380px]:px-2 py-1.5 text-xs text-[#111] hover:bg-[#ECECEC] transition-colors"
            >
              <Layers className="h-3.5 w-3.5 text-[#111]" />
              <span>{currentPanelMeta?.label || "Conversation"}</span>
            </button>

            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Return to Core"
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3 max-[380px]:px-2 py-1.5 text-xs text-[#404040] hover:text-[#111] hover:bg-[#ECECEC] transition-colors"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Core</span>
            </button>
          </div>
        </header>

        {/* Contextual Module Switcher */}
        {moduleTrayOpen && (
          <div className="border-b border-neutral-200 bg-[#FAFAFA] px-4 sm:px-6 py-3 shrink-0">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#636363]">
                Contextual Modules
              </span>
              <button
                type="button"
                aria-label="Close module tray"
                onClick={() => setModuleTrayOpen(false)}
                className="text-[#636363] hover:text-[#111] p-1"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PHASE_4_PANELS.map((panel) => (
                <button
                  key={panel.id}
                  type="button"
                  onClick={() => {
                    setActivePanel(panel.id);
                    setModuleTrayOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs border transition-colors ${
                    activePanel === panel.id
                      ? "border-[#111] bg-[#111] text-white"
                      : "border-neutral-300 bg-white text-[#404040] hover:text-[#111] hover:bg-[#ECECEC]"
                  }`}
                >
                  <span>{panel.label}</span>
                  {panel.tag && (
                    <span
                      className={`font-mono text-[9px] ${
                        activePanel === panel.id ? "text-neutral-300" : "text-[#636363]"
                      }`}
                    >
                      {panel.tag}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Active Contextual Panel */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 bg-white text-[#111]">
          {dbErrorNotice && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900"
            >
              {dbErrorNotice}
            </div>
          )}

          {activePanel === "conversation" && (
            <div className={`relative h-full flex flex-col gap-3 ${historyOpen && session.authenticated ? "lg:pl-[19rem]" : ""}`}>
              {/* Minimal Conversation Status & Controls Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#636363] font-mono shrink-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[#404040]">
                    {activeWorkspace ? activeWorkspace.name : scope === "personal" ? "Personal" : "Professional · IGPL"}
                  </span>
                  {session.authenticated && (
                    <span className="text-emerald-700">
                      · {activeConversationId ? "Chat history" : "New chat"}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="hidden xl:inline text-[#636363]">
                    {aiProviderStatus === "available"
                      ? `AI Available · ${aiModel || "Verified"}`
                      : aiProviderStatus === "quota_exceeded"
                        ? "AI Key Configured · Rate / Quota Limited"
                        : aiProviderStatus === "degraded" || aiProviderStatus === "unreachable"
                          ? "AI Key Configured · Temporarily Unavailable"
                          : aiConfigured === true
                            ? "AI Configured · Checking Availability..."
                            : "AI Provider Not Configured"}
                  </span>

                  {session.authenticated && (
                    <>
                      <button
                        type="button"
                        onClick={() => setHistoryOpen((v) => !v)}
                        aria-expanded={historyOpen}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] transition-colors ${
                          historyOpen
                            ? "border-[#111] bg-[#111] text-white"
                            : "border-neutral-300 bg-white text-[#404040] hover:text-[#111] hover:bg-[#ECECEC]"
                        }`}
                      >
                        <History className="h-3 w-3" />
                        <span>History ({conversations.length})</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSending}
                        onClick={() => {
                          onNewConversation();
                          setHistoryOpen(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-[11px] text-[#404040] hover:text-[#111] hover:bg-[#ECECEC] disabled:opacity-50"
                      >
                        <Plus className="h-3 w-3" />
                        <span>New</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Contextual Workspace Conversation History Panel */}
              {historyOpen && session.authenticated && (
                <div className="z-10 rounded-2xl border border-neutral-200 bg-white shadow-lg p-3 space-y-2 shrink-0 max-h-[38%] overflow-y-auto lg:absolute lg:inset-y-0 lg:left-0 lg:w-72 lg:max-h-full">
                  <div className="flex justify-between items-center text-sm font-medium text-[#111]">
                    <span>History</span>
                    <button
                      type="button"
                      aria-label="Close history"
                      onClick={() => setHistoryOpen(false)}
                      className="text-[#636363] hover:text-[#111] p-1"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <AppShortcuts compact />
                  <div className="flex items-center gap-2 rounded-lg border border-neutral-300 bg-[#FAFAFA] px-2.5 py-1.5">
                    <Search className="h-3.5 w-3.5 text-[#636363] shrink-0" />
                    <label htmlFor="conv-search" className="sr-only">
                      Search conversations
                    </label>
                    <input
                      id="conv-search"
                      value={conversationSearch}
                      onChange={(e) => onSearchConversations(e.target.value)}
                      placeholder="Search conversations..."
                      className="flex-1 bg-transparent text-xs text-[#111] placeholder:text-[#636363] focus:outline-none"
                    />
                  </div>

                  {conversations.length === 0 ? (
                    <p className="text-[11px] text-[#636363] py-1">
                      No saved conversations in this workspace yet.
                    </p>
                  ) : (
                    <div className="space-y-1">
                      {conversations.map((conv) => (
                        <div
                          key={conv.id}
                          className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs border ${
                            conv.id === activeConversationId
                              ? "border-[#111] bg-[#ECECEC] text-[#111] font-medium"
                              : "border-neutral-200 bg-[#FAFAFA] text-[#404040] hover:border-neutral-300 hover:text-[#111]"
                          }`}
                        >
                          {renamingId === conv.id ? (
                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                await onRenameConversation(conv.id, renameDraft);
                                setRenamingId(null);
                              }}
                              className="flex-1 flex items-center gap-1.5"
                            >
                              <input
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                className="flex-1 rounded border border-neutral-400 bg-white px-2 py-0.5 text-xs text-[#111]"
                                autoFocus
                              />
                              <button
                                type="submit"
                                className="text-[10px] font-mono text-emerald-700 px-1.5"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setRenamingId(null)}
                                className="text-[10px] font-mono text-[#636363]"
                              >
                                Cancel
                              </button>
                            </form>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectConversation(conv.id);
                                  setHistoryOpen(false);
                                }}
                                className="flex-1 text-left truncate"
                              >
                                {conv.title || "Untitled conversation"}
                              </button>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  aria-label={`Rename ${conv.title || "conversation"}`}
                                  onClick={() => {
                                    setRenamingId(conv.id);
                                    setRenameDraft(conv.title || "");
                                  }}
                                  className="text-[#636363] hover:text-[#111] p-1"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Delete ${conv.title || "conversation"}`}
                                  onClick={() => void onDeleteConversation(conv.id)}
                                  className="text-[#636363] hover:text-red-700 p-1"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div
                ref={chatScrollRef}
                onScroll={() => {
                  const el = chatScrollRef.current;
                  if (!el) return;
                  isNearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 96;
                }}
                className="flex-1 space-y-3 overflow-y-auto pr-1 min-h-0"
              >
                {session.supabaseConfigured && !session.authenticated && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                    <span>{linkFailed ? "Sign-in link failed. Request a new link in this browser." : "Sign in to chat and save your history."}</span>
                    <button
                      type="button"
                      onClick={() => setActivePanel("settings")}
                      className="rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-[11px] font-mono text-amber-950 hover:bg-amber-100"
                    >
                      Open Account &amp; Security
                    </button>
                  </div>
                )}

                {messages.length === 0 ? (
                  <section className="flex min-h-full flex-col items-center justify-center gap-5 max-[380px]:gap-2 max-[380px]:py-2 rounded-3xl bg-white py-6 text-center">
                    <JabzenLogo size={62} showWordmark={false} />
                    <h2 className="text-2xl max-[380px]:text-xl sm:text-3xl font-semibold tracking-tight text-[#111]">What’s on your mind?</h2>
                    <p className="text-xs text-[#636363]">Quick links · Open in a new tab</p>
                    <AppShortcuts />
                  </section>
                ) : (
                  messages.map((turn) => (
                    <div
                      key={turn.id}
                      className={`rounded-2xl px-4 py-3 text-sm leading-relaxed w-fit max-w-[94%] sm:max-w-[80%] [overflow-wrap:anywhere] sm:text-base sm:leading-7 ${
                        turn.role === "user"
                          ? "ml-auto bg-[#111] border border-[#111] text-white"
                          : "mr-auto bg-[#F5F5F5] border border-neutral-200 text-[#111]"
                      }`}
                    >
                      <div
                        className={`flex items-center justify-between gap-4 mb-1.5 font-mono text-[10px] ${
                          turn.role === "user" ? "text-neutral-300" : "text-[#636363]"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span>{turn.role === "user" ? "You" : "jabzen"}</span>
                          {turn.status === "streaming" && (
                            <span className="inline-flex items-center gap-1 text-[#111] font-medium">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#111] motion-safe:animate-pulse" />
                              {turn.content ? "Streaming" : "Thinking"}
                            </span>
                          )}
                          {turn.status === "interrupted" && (
                            <span className="text-amber-800 font-medium">Interrupted</span>
                          )}
                          {turn.status === "error" && (
                            <span className="text-red-700 font-medium">Error</span>
                          )}
                          {typeof turn.memoriesUsedCount === "number" && turn.memoriesUsedCount > 0 && (
                            <span className="text-[#404040]">
                              · {turn.memoriesUsedCount} memory
                            </span>
                          )}
                        </span>
                        <span>{turn.timestamp}</span>
                      </div>

                      {turn.role === "assistant" ? (
                        turn.status === "streaming" && !turn.content ? (
                          <div className="flex items-center gap-1.5 py-1 text-xs text-[#636363]" role="status">
                            <span className="h-1.5 w-1.5 rounded-full bg-neutral-500 motion-safe:animate-bounce" />
                            <span className="h-1.5 w-1.5 rounded-full bg-neutral-500 motion-safe:animate-bounce [animation-delay:120ms]" />
                            <span className="h-1.5 w-1.5 rounded-full bg-neutral-500 motion-safe:animate-bounce [animation-delay:240ms]" />
                            <span className="ml-1 font-mono">Thinking…</span>
                          </div>
                        ) : (
                          <MarkdownMessage content={turn.content} />
                        )
                      ) : (
                        <p className="whitespace-pre-line">{turn.content}</p>
                      )}

                      {turn.role === "assistant" && turn.status !== "streaming" && (
                        <div className="mt-2 pt-1.5 border-t border-neutral-200 space-y-1.5 font-mono text-[10px] text-[#636363]">
                          <div className="flex flex-wrap items-center gap-3">
                            {turn.content && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await navigator.clipboard.writeText(turn.content);
                                    setCopiedTurnId(turn.id);
                                    window.setTimeout(() => setCopiedTurnId(null), 1500);
                                  } catch {
                                    // Clipboard unavailable
                                  }
                                }}
                                className="inline-flex items-center gap-1 hover:text-[#111] transition-colors py-0.5"
                              >
                                {copiedTurnId === turn.id ? (
                                  <Check className="h-3 w-3 text-emerald-700" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                <span>{copiedTurnId === turn.id ? "Copied" : "Copy"}</span>
                              </button>
                            )}
                            {session.authenticated && !turn.id.startsWith("sys-") && !turn.id.startsWith("err-") && (
                              <>
                                <button
                                  type="button"
                                  disabled={isSending}
                                  onClick={() => void onRetryMessage(turn.id)}
                                  className="inline-flex items-center gap-1 hover:text-[#111] disabled:opacity-40 transition-colors py-0.5"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  <span>Retry</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onSubmitFeedback(
                                      turn.id,
                                      "helpful",
                                      "User marked response helpful"
                                    )
                                  }
                                  aria-label="Mark response helpful"
                                  className="inline-flex items-center gap-1 hover:text-emerald-800 transition-colors py-0.5"
                                >
                                  <ThumbsUp className="h-3 w-3" />
                                  <span>Helpful</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCorrectingTurnId(
                                      correctingTurnId === turn.id ? null : turn.id
                                    );
                                    setCorrectionDraft("");
                                  }}
                                  aria-label="Improve or correct response"
                                  className="inline-flex items-center gap-1 hover:text-amber-800 transition-colors py-0.5"
                                >
                                  <ThumbsDown className="h-3 w-3" />
                                  <span>Improve</span>
                                </button>
                              </>
                            )}
                          </div>
                          {correctingTurnId === turn.id && (
                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                const note = correctionDraft.trim() || "Response needs improvement";
                                await onSubmitFeedback(turn.id, "user_correction", note, note);
                                setCorrectingTurnId(null);
                                setCorrectionDraft("");
                              }}
                              className="flex gap-1.5 pt-1"
                            >
                              <input
                                value={correctionDraft}
                                onChange={(e) => setCorrectionDraft(e.target.value)}
                                placeholder="e.g., Too long, keep concise / use Hinglish..."
                                aria-label="Improvement feedback"
                                className="flex-1 rounded border border-neutral-300 bg-white px-2.5 py-1 text-[11px] font-sans text-[#111] placeholder:text-[#636363]"
                              />
                              <button
                                type="submit"
                                className="rounded bg-[#111] hover:bg-neutral-800 px-2.5 py-1 text-[10px] text-white"
                              >
                                Send
                              </button>
                            </form>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>

              <div className="space-y-2 pt-2 border-t border-neutral-200 shrink-0">
                {memoryNotice && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-[#FAFAFA] px-3 py-1.5 text-xs text-[#111]">
                    <span
                      role="status"
                      className={
                        /^(Saved |Already remembered|Approved & saved)/.test(memoryNotice)
                          ? "text-emerald-800"
                          : /failed|could not|blocked|unable/i.test(memoryNotice)
                            ? "text-red-700"
                            : "text-[#404040]"
                      }
                    >
                      {memoryNotice}
                    </span>
                    <button
                      type="button"
                      onClick={onDismissMemoryNotice}
                      aria-label="Dismiss memory notice"
                      className="text-[#636363] hover:text-[#111] p-0.5"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {session.authenticated && memoryProposals.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-[#111]">
                    <div className="min-w-0 flex-1">
                      <span className="font-mono text-[10px] uppercase text-emerald-800 font-semibold mr-2">
                        Suggested Memory
                      </span>
                      <span className="font-medium text-[#111]">{memoryProposals[0].title}:</span>{" "}
                      <span className="text-[#404040]">{memoryProposals[0].content}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void onResolveProposal(memoryProposals[0].id, "approve")}
                        className="rounded-lg bg-[#111] hover:bg-neutral-800 px-2.5 py-1 text-[11px] text-white"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void onResolveProposal(memoryProposals[0].id, "reject")}
                        className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-[11px] text-[#404040] hover:text-[#111] hover:bg-[#ECECEC]"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!input.trim() || isSending) return;
                    isNearBottomRef.current = true;
                    onSendMessage(input);
                    setInput("");
                  }}
                  className="flex items-center gap-2 rounded-2xl border border-neutral-300 bg-[#FAFAFA] px-4 py-2.5 focus-within:border-[#111] focus-within:bg-white transition-colors"
                >
                  <label htmlFor="workspace-chat-input" className="sr-only">
                    Message JABZEN
                  </label>
                  <input
                    id="workspace-chat-input"
                    autoFocus
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Message jabzen..."
                    className="min-w-0 flex-1 bg-transparent text-base text-[#111] placeholder:text-[#636363] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={onRequestVoice}
                    aria-label={coreState === "listening" ? "Stop voice input" : "Start voice input"}
                    className={`rounded-xl p-2 border transition-colors ${
                      coreState === "listening"
                        ? "border-[#111] bg-[#111] text-white"
                        : "border-neutral-300 bg-white text-[#404040] hover:text-[#111] hover:bg-[#ECECEC]"
                    }`}
                  >
                    {coreState === "listening" ? (
                      <MicOff className="h-4 w-4" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                  </button>
                  {isSending ? (
                    <button
                      type="button"
                      onClick={onStopStreaming}
                      aria-label="Stop generation"
                      className="rounded-xl bg-red-700 hover:bg-red-800 p-2 text-white transition-colors"
                    >
                      <Square className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={!input.trim()}
                      aria-label="Send message"
                      className="rounded-xl bg-[#111] hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed p-2 text-white transition-colors"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                  )}
                </form>

                {voiceNotice && (
                  <p role="status" className="font-mono text-[11px] text-amber-800">
                    {voiceNotice}
                  </p>
                )}
              </div>
            </div>
          )}

          {activePanel === "projects" && (
            <div className="space-y-5">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#636363]">
                  Preserved Portfolio Dataset · portfolio-data.json
                </div>
                <h2 className="font-display text-xl font-semibold mt-1 text-[#111]">{igpl.title}</h2>
                <p className="text-xs text-[#404040] mt-1">{igpl.subtitle}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {igpl.franchiseAccounts.map((f) => (
                  <a
                    key={f.handle}
                    href={f.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-neutral-200 bg-[#FAFAFA] p-3 flex items-center justify-between gap-2 hover:border-neutral-400 hover:bg-[#ECECEC] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-8 w-8 rounded-lg flex items-center justify-center font-mono text-[11px] font-bold text-white shrink-0"
                        style={{ backgroundColor: f.color }}
                      >
                        {f.initials}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#111] truncate">{f.name}</div>
                        <div className="font-mono text-[10px] text-[#636363] truncate">{f.handle}</div>
                      </div>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 text-[#636363] shrink-0" />
                  </a>
                ))}
              </div>
              <div>
                <h3 className="font-display text-sm font-semibold mb-2 text-[#111]">
                  Preserved Brands ({brands.length})
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {brands.map((b) => (
                    <div
                      key={b.name}
                      className="rounded-xl border border-neutral-200 bg-[#FAFAFA] p-2.5 flex flex-col items-center gap-1.5 text-center"
                    >
                      <img
                        src={`/${b.logo}`}
                        alt={b.name}
                        className="h-9 w-9 object-contain rounded bg-neutral-900 p-1"
                      />
                      <span className="text-[11px] text-[#111] font-medium">{b.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activePanel === "memory" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold flex items-center gap-2 text-[#111]">
                    <BrainCircuit className="h-4 w-4 text-[#111]" /> Semantic AI Memory
                  </h2>
                  <p className="text-xs text-[#404040]">
                    {session.authenticated
                      ? `PostgreSQL RLS Active · ${activeWorkspace?.name || "Workspace"} · ${
                          embeddingConfig?.configured
                            ? `${embeddingConfig.provider} (${embeddingConfig.model})`
                            : "Lexical fallback"
                        }`
                      : "Session-local memory (sign in under Account & Security to enable pgvector semantic memory)."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {session.authenticated && (
                    <button
                      type="button"
                      onClick={() => void onToggleMemoryConsent(!memoryLearningConsent)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                        memoryLearningConsent
                          ? "border-emerald-300 bg-emerald-50 text-emerald-900 font-medium"
                          : "border-neutral-300 bg-white text-[#404040] hover:bg-[#ECECEC]"
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Suggestions: {memoryLearningConsent ? "On" : "Paused"}</span>
                    </button>
                  )}
                  {session.authenticated && (
                    <button
                      type="button"
                      aria-pressed={evolutionConsent}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                        evolutionConsent
                          ? "border-emerald-300 bg-emerald-50 text-emerald-900 font-medium"
                          : "border-neutral-300 bg-white text-[#404040] hover:bg-[#ECECEC]"
                      }`}
                      onClick={() => void onToggleMemoryConsent(!evolutionConsent, true)}
                    >
                      <span>Feedback proposals: {evolutionConsent ? "On" : "Paused"}</span>
                    </button>
                  )}
                  {session.authenticated &&
                    memories.some(
                      (m) => m.embeddingStatus && m.embeddingStatus !== "indexed"
                    ) && (
                      <button
                        type="button"
                        onClick={() => void onReindexMemories()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-[#111] hover:bg-[#ECECEC] transition-colors"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Index Pending
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={exportMemories}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-[#111] hover:bg-[#ECECEC] transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" /> Export JSON
                  </button>
                </div>
              </div>

              {memoryNotice && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-[#FAFAFA] px-3 py-2 text-xs text-[#111]">
                  <span
                    role="status"
                    className={
                      /^(Saved |Already remembered|Approved & saved)/.test(memoryNotice)
                        ? "text-emerald-800"
                        : /failed|could not|blocked|unable/i.test(memoryNotice)
                          ? "text-red-700"
                          : "text-[#404040]"
                    }
                  >
                    {memoryNotice}
                  </span>
                  <button
                    type="button"
                    onClick={onDismissMemoryNotice}
                    aria-label="Dismiss memory notification"
                    className="text-[#636363] hover:text-[#111] p-0.5"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Consent-gated Suggested Memories Queue */}
              {session.authenticated && memoryProposals.length > 0 && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono uppercase text-emerald-900 font-semibold">
                    <span>Suggested Memories Awaiting Approval ({memoryProposals.length})</span>
                  </div>
                  <div className="space-y-2">
                    {memoryProposals.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-lg border border-neutral-200 bg-white p-2.5 text-xs space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#111]">{p.title}</span>
                            <span className="rounded bg-[#ECECEC] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#404040]">
                              {p.category}
                            </span>
                            <span className="font-mono text-[10px] text-[#636363]">
                              ai_inferred · conf {Number(p.confidence).toFixed(2)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void onResolveProposal(p.id, "approve")}
                              className="rounded bg-[#111] hover:bg-neutral-800 px-2.5 py-0.5 text-[11px] text-white"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => void onResolveProposal(p.id, "reject")}
                              className="rounded border border-neutral-300 bg-white px-2.5 py-0.5 text-[11px] text-[#404040] hover:text-[#111] hover:bg-[#ECECEC]"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                        <p className="text-[#404040]">{p.content}</p>
                        {p.rationale && <p className="text-[11px] text-[#636363]">{p.rationale}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Semantic Search + Category Filter */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void onSearchMemories(memSearch, memFilterCat);
                }}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-200 bg-[#FAFAFA] p-2.5"
              >
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#636363]" />
                  <input
                    value={memSearch}
                    onChange={(e) => setMemSearch(e.target.value)}
                    placeholder="Semantic or keyword search..."
                    aria-label="Search memories"
                    className="w-full rounded-lg border border-neutral-300 bg-white pl-8 pr-2.5 py-1.5 text-xs text-[#111] placeholder:text-[#636363] focus:border-[#111] focus:outline-none"
                  />
                </div>
                <select
                  value={memFilterCat}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    setMemFilterCat(nextCat);
                    void onSearchMemories(memSearch, nextCat);
                  }}
                  aria-label="Filter memories by category"
                  className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-[#111] focus:border-[#111] focus:outline-none"
                >
                  <option value="all">All categories</option>
                  {MEMORY_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="rounded-lg bg-[#111] hover:bg-neutral-800 px-3 py-1.5 text-xs text-white transition-colors"
                >
                  Search
                </button>
                {(memSearch || memFilterCat !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      setMemSearch("");
                      setMemFilterCat("all");
                      void onSearchMemories("", "all");
                    }}
                    className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-[#404040] hover:text-[#111] hover:bg-[#ECECEC]"
                  >
                    Reset
                  </button>
                )}
              </form>

              {memoryRetrievalMode && (
                <div className="font-mono text-[10px] text-[#404040]">
                  Active search mode: {memoryRetrievalMode}
                </div>
              )}

              {/* Create Verified Memory Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!memTitle.trim() || !memContent.trim()) return;
                  onAddMemory(memTitle, memContent, memCat, {
                    importance: memImportance,
                    visibility: memVisibility,
                    retentionPolicy: memRetention,
                  });
                  setMemTitle("");
                  setMemContent("");
                }}
                className="rounded-xl border border-neutral-200 bg-[#FAFAFA] p-3 space-y-2"
              >
                <div className="flex flex-wrap gap-2">
                  <label htmlFor="mem-title" className="sr-only">Memory title</label>
                  <input
                    id="mem-title"
                    value={memTitle}
                    onChange={(e) => setMemTitle(e.target.value)}
                    placeholder="Memory title..."
                    className="flex-1 min-w-[160px] rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-[#111] placeholder:text-[#636363] focus:border-[#111] focus:outline-none"
                  />
                  <label htmlFor="mem-cat" className="sr-only">Memory category</label>
                  <select
                    id="mem-cat"
                    value={memCat}
                    onChange={(e) => setMemCat(e.target.value as MemoryRecord["category"])}
                    className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-[#111] focus:border-[#111] focus:outline-none"
                  >
                    {MEMORY_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={memImportance}
                    onChange={(e) => setMemImportance(Number(e.target.value))}
                    aria-label="Importance priority"
                    className="rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-xs text-[#111] focus:border-[#111] focus:outline-none"
                  >
                    <option value={5}>P5 Critical</option>
                    <option value={4}>P4 High</option>
                    <option value={3}>P3 Normal</option>
                    <option value={2}>P2 Low</option>
                    <option value={1}>P1 Note</option>
                  </select>
                  <select
                    value={memVisibility || "private"}
                    onChange={(e) => setMemVisibility(e.target.value as MemoryRecord["visibility"])}
                    aria-label="Visibility scope"
                    className="rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-xs text-[#111] focus:border-[#111] focus:outline-none"
                  >
                    <option value="private">Private</option>
                    <option value="workspace_team">Team Shared</option>
                  </select>
                  <select
                    value={memRetention}
                    onChange={(e) => setMemRetention(e.target.value as MemoryRecord["retentionPolicy"])}
                    aria-label="Retention policy"
                    className="rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-xs text-[#111] focus:border-[#111] focus:outline-none"
                  >
                    <option value="persistent">Persistent</option>
                    <option value="temporary_90d">90 Days</option>
                    <option value="temporary_30d">30 Days</option>
                    <option value="session">Session</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <label htmlFor="mem-content" className="sr-only">Memory content</label>
                  <input
                    id="mem-content"
                    value={memContent}
                    onChange={(e) => setMemContent(e.target.value)}
                    placeholder="Confirmed preference, rule, workflow, decision, or fact..."
                    className="flex-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-[#111] placeholder:text-[#636363] focus:border-[#111] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[#111] hover:bg-neutral-800 px-3 py-1.5 text-xs text-white transition-colors"
                  >
                    Save
                  </button>
                </div>
              </form>

              <p className="text-[11px] text-[#636363]">
                Deleting a memory removes it and its embedding from retrieval, while keeping original conversation messages intact.
              </p>

              <div className="space-y-2">
                {memories.length === 0 ? (
                  <p className="text-xs text-[#636363] py-3">
                    No matching memories in this workspace yet. Add one above or say &quot;Remember that...&quot; in chat.
                  </p>
                ) : (
                  memories.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-neutral-200 bg-[#FAFAFA] p-3 text-xs space-y-1.5"
                    >
                      {editingMemoryId === m.id ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            await onEditMemory(m.id, {
                              title: editMemTitle,
                              content: editMemContent,
                              category: editMemCat,
                              importance: editMemImportance,
                              confirmationStatus: "confirmed",
                            });
                            setEditingMemoryId(null);
                          }}
                          className="space-y-2"
                        >
                          <div className="flex flex-wrap gap-2">
                            <input
                              value={editMemTitle}
                              onChange={(e) => setEditMemTitle(e.target.value)}
                              className="flex-1 min-w-[140px] rounded border border-neutral-300 bg-white px-2 py-1 text-xs text-[#111]"
                            />
                            <select
                              value={editMemCat}
                              onChange={(e) =>
                                setEditMemCat(e.target.value as MemoryRecord["category"])
                              }
                              className="rounded border border-neutral-300 bg-white px-2 py-1 text-xs text-[#111]"
                            >
                              {MEMORY_CATEGORIES.map((c) => (
                                <option key={c.value} value={c.value}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                            <select
                              value={editMemImportance}
                              onChange={(e) => setEditMemImportance(Number(e.target.value))}
                              className="rounded border border-neutral-300 bg-white px-2 py-1 text-xs text-[#111]"
                            >
                              <option value={5}>P5</option>
                              <option value={4}>P4</option>
                              <option value={3}>P3</option>
                              <option value={2}>P2</option>
                              <option value={1}>P1</option>
                            </select>
                          </div>
                          <input
                            value={editMemContent}
                            onChange={(e) => setEditMemContent(e.target.value)}
                            className="w-full rounded border border-neutral-300 bg-white px-2 py-1 text-xs text-[#111]"
                          />
                          <div className="flex gap-2">
                            <button
                              type="submit"
                              className="rounded bg-[#111] hover:bg-neutral-800 px-2.5 py-1 text-xs text-white"
                            >
                              Save Changes
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingMemoryId(null)}
                              className="rounded border border-neutral-300 bg-white px-2.5 py-1 text-xs text-[#404040] hover:text-[#111]"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-[#111]">{m.title}</span>
                              <span className="rounded bg-[#ECECEC] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#404040]">
                                {m.category}
                              </span>
                              {m.embeddingStatus && (
                                <span
                                  className={`rounded px-1.5 py-0.5 font-mono text-[9px] uppercase border ${
                                    m.embeddingStatus === "indexed"
                                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                      : m.embeddingStatus === "failed"
                                        ? "bg-red-50 text-red-800 border-red-200"
                                        : "bg-[#ECECEC] text-[#404040] border-neutral-300"
                                  }`}
                                >
                                  {m.embeddingStatus}
                                </span>
                              )}
                              {typeof m.semanticSimilarity === "number" && m.semanticSimilarity > 0 && (
                                <span className="font-mono text-[10px] text-[#404040]">
                                  {(m.semanticSimilarity * 100).toFixed(0)}% match
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMemoryId(m.id);
                                  setEditMemTitle(m.title);
                                  setEditMemContent(m.content);
                                  setEditMemCat(m.category);
                                  setEditMemImportance(m.importance ?? 3);
                                }}
                                aria-label={`Edit ${m.title}`}
                                className="text-[#636363] hover:text-[#111] p-1"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteMemory(m.id)}
                                aria-label={`Delete ${m.title}`}
                                className="text-[#636363] hover:text-red-700 p-1"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <p className="text-[#404040]">{m.content}</p>
                          <div className="font-mono text-[10px] text-[#636363]">
                            {m.ownership} · P{m.importance ?? 3} · Source: {m.source} ·{" "}
                            {m.confirmationStatus} · {m.visibility || "private"} ·{" "}
                            {m.retentionPolicy}
                            {m.retrievalCount ? ` · Retrieved ${m.retrievalCount}x` : ""}
                            {m.embeddingError ? ` · Embed note: ${m.embeddingError}` : ""}
                          </div>
                        </>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activePanel === "dna" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold flex items-center gap-2 text-[#111]">
                    <Sparkles className="h-4 w-4 text-[#111]" /> Digital DNA &amp; Constitution
                  </h2>
                  <p className="text-xs text-[#404040]">
                    Constitution v{constitutionSummary?.version || "1.0.0"} ·{" "}
                    {constitutionSummary?.valid !== false ? "Integrity Verified" : "Integrity Warning"} ·
                    Core &amp; Safety DNA locked against unapproved runtime modification
                  </p>
                </div>
                {session.authenticated && (
                  <button
                    type="button"
                    onClick={() => void onRunEvaluation()}
                    className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-[#111] hover:bg-[#ECECEC] transition-colors"
                  >
                    Run Baseline vs DNA Eval
                  </button>
                )}
              </div>

              {dnaNotice && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-[#FAFAFA] px-3 py-2 text-xs text-[#111]">
                  <span>{dnaNotice}</span>
                  <button
                    type="button"
                    onClick={onDismissDnaNotice}
                    aria-label="Dismiss intelligence notice"
                    className="text-[#636363] hover:text-[#111] p-0.5"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Personality & Natural Communication Contract */}
              <section className="rounded-2xl border border-neutral-200 bg-[#FAFAFA] p-4 space-y-3">
                <h3 className="text-sm font-semibold text-[#111]">
                  Personal Behavioural Preferences
                </h3>
                <p className="text-[11px] text-[#404040]">
                  Personal preferences adapt JABZEN&apos;s tone without ever overriding Constitution, Safety DNA, or Workspace Isolation.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-[#404040] font-medium">Formality</span>
                    <select
                      value={personality.communication_formality}
                      onChange={(e) =>
                        void onUpdatePersonality({
                          communication_formality: e.target.value as PersonalityConfig["communication_formality"],
                        })
                      }
                      className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-[#111] focus:border-[#111] focus:outline-none"
                    >
                      <option value="casual">Casual</option>
                      <option value="balanced">Balanced</option>
                      <option value="formal">Formal</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#404040] font-medium">Response Length</span>
                    <select
                      value={personality.response_length}
                      onChange={(e) =>
                        void onUpdatePersonality({
                          response_length: e.target.value as PersonalityConfig["response_length"],
                        })
                      }
                      className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-[#111] focus:border-[#111] focus:outline-none"
                    >
                      <option value="concise">Concise</option>
                      <option value="balanced">Balanced</option>
                      <option value="detailed">Detailed</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#404040] font-medium">Humour</span>
                    <select
                      value={personality.humor_level}
                      onChange={(e) =>
                        void onUpdatePersonality({
                          humor_level: e.target.value as PersonalityConfig["humor_level"],
                        })
                      }
                      className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-[#111] focus:border-[#111] focus:outline-none"
                    >
                      <option value="off">Off</option>
                      <option value="subtle">Subtle</option>
                      <option value="natural">Natural</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#404040] font-medium">Friendliness</span>
                    <select
                      value={personality.friendliness}
                      onChange={(e) =>
                        void onUpdatePersonality({
                          friendliness: e.target.value as PersonalityConfig["friendliness"],
                        })
                      }
                      className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-[#111] focus:border-[#111] focus:outline-none"
                    >
                      <option value="direct">Direct</option>
                      <option value="warm">Warm</option>
                      <option value="supportive">Supportive</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#404040] font-medium">Voice Persona Contract</span>
                    <select
                      value={personality.voice_persona}
                      onChange={(e) =>
                        void onUpdatePersonality({
                          voice_persona: e.target.value as PersonalityConfig["voice_persona"],
                        })
                      }
                      className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-[#111] focus:border-[#111] focus:outline-none"
                    >
                      <option value="neutral">Neutral</option>
                      <option value="female_warm">Female Warm (Contract)</option>
                      <option value="male_calm">Male Calm (Contract)</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#404040] font-medium">Evolution Autonomy (0-2)</span>
                    <select
                      value={personality.evolution_autonomy_level}
                      onChange={(e) =>
                        void onUpdatePersonality({
                          evolution_autonomy_level: Number(e.target.value) as 0 | 1 | 2,
                        })
                      }
                      className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-[#111] focus:border-[#111] focus:outline-none"
                    >
                      <option value={0}>Level 0 · Observe &amp; Respond</option>
                      <option value={1}>Level 1 · Approved Preferences</option>
                      <option value={2}>Level 2 · Suggest Improvements</option>
                    </select>
                  </label>
                </div>
              </section>

              {/* Evaluation Comparison Snapshot */}
              {evalReport && (
                <section className="rounded-2xl border border-neutral-200 bg-[#FAFAFA] p-4 text-xs space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#111]">
                      Reproducible Evaluation ({evalReport.suiteName})
                    </span>
                    <span className="font-mono text-[11px] text-emerald-800 font-semibold">
                      Baseline {(evalReport.baselineScore * 100).toFixed(0)}% → DNA{" "}
                      {(evalReport.postChangeScore * 100).toFixed(0)}%
                    </span>
                  </div>
                  <p className="text-[#404040]">
                    {evalReport.metrics.postChangePassed}/{evalReport.totalCases} synthetic checks passed (Hindi/English/Hinglish honesty, prompt-injection containment, and preference adherence).
                  </p>
                </section>
              )}

              {/* Controlled Evolution Proposals & Rollback History */}
              <section className="rounded-2xl border border-neutral-200 bg-[#FAFAFA] p-4 space-y-2.5">
                <h3 className="text-sm font-semibold text-[#111]">
                  Evolution Registry &amp; Version History
                </h3>
                {evolutionProposals.length === 0 ? (
                  <p className="text-xs text-[#636363]">
                    No evolution proposals yet. Use &quot;Improve&quot; feedback on a response (e.g. ask for concise replies) to generate a reviewable improvement proposal.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {evolutionProposals.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-xl border border-neutral-200 bg-white p-3 text-xs space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#111]">{p.title}</span>
                            <span className="font-mono text-[10px] text-[#636363]">
                              {p.version_tag}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[9px] uppercase border ${
                                p.status === "active"
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                  : p.status === "rolled_back"
                                    ? "bg-amber-50 text-amber-900 border-amber-200"
                                    : "bg-[#ECECEC] text-[#404040] border-neutral-300"
                              }`}
                            >
                              {p.status}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {p.status === "proposed" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void onResolveEvolution(p.id, "approve_apply")}
                                  className="rounded bg-[#111] hover:bg-neutral-800 px-2.5 py-0.5 text-[11px] text-white"
                                >
                                  Approve &amp; Apply
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void onResolveEvolution(p.id, "reject")}
                                  className="rounded border border-neutral-300 bg-white px-2.5 py-0.5 text-[11px] text-[#404040] hover:text-[#111] hover:bg-[#ECECEC]"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {p.status === "active" && (
                              <button
                                type="button"
                                onClick={() =>
                                  void onResolveEvolution(p.id, "rollback", "User requested rollback")
                                }
                                className="rounded border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] text-amber-900 hover:bg-amber-100"
                              >
                                Rollback
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-[#404040]">{p.proposed_change}</p>
                        <div className="font-mono text-[10px] text-[#636363]">
                          Observed: {p.problem_observed} · Risks: {p.potential_risks}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Live Capability Registry */}
              <section className="rounded-2xl border border-neutral-200 bg-[#FAFAFA] p-4 space-y-2.5">
                <h3 className="text-sm font-semibold text-[#111]">
                  Live Capability Registry (Honest Availability)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {capabilities.map((cap) => (
                    <div
                      key={cap.id}
                      className="rounded-xl border border-neutral-200 bg-white p-2.5 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#111]">{cap.name}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[9px] uppercase border ${
                            cap.status === "available" || cap.status === "available_with_auth"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : cap.status === "degraded" || cap.status === "temporarily_unavailable"
                                ? "bg-amber-50 text-amber-900 border-amber-200"
                                : "bg-[#ECECEC] text-[#404040] border-neutral-300"
                          }`}
                        >
                          {cap.status}
                        </span>
                      </div>
                      <div className="font-mono text-[10px] text-[#636363]">
                        Risk: {cap.riskLevel} · {cap.verificationRequirements}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {activePanel === "settings" && (
            <div className="space-y-6">
              {/* Supabase Auth & Connection Card */}
              <section className="rounded-2xl border border-neutral-200 bg-[#FAFAFA] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-base font-semibold flex items-center gap-2 text-[#111]">
                    <Lock className="h-4 w-4 text-[#111]" /> Supabase Auth &amp; Database Status
                  </h2>
                  <span className="font-mono text-[10px] uppercase text-[#636363]">
                    Env: {session.supabaseConfigured ? "Configured" : "Pending .env.local"} · Schema:{" "}
                    {databaseSchemaReady === true
                      ? "Ready"
                      : databaseSchemaReady === false
                        ? "Migration Needed"
                        : "Pending"}
                  </span>
                </div>

                {!session.supabaseConfigured ? (
                  <p className="text-xs text-[#404040] leading-relaxed">
                    Add <code className="font-mono text-[#111] bg-[#ECECEC] px-1 rounded">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                    <code className="font-mono text-[#111] bg-[#ECECEC] px-1 rounded">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
                    <code className="font-mono text-[#111] bg-[#ECECEC] px-1 rounded">.env.local</code> (see{" "}
                    <code className="font-mono text-[#111] bg-[#ECECEC] px-1 rounded">docs/PHASE_4_SETUP_GUIDE.md</code>), apply
                    migrations <code className="font-mono text-[#111] bg-[#ECECEC] px-1 rounded">0001</code> +{" "}
                    <code className="font-mono text-[#111] bg-[#ECECEC] px-1 rounded">0002</code>, and restart the server.
                  </p>
                ) : session.authenticated ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-[#404040]">
                      Signed in as <span className="font-mono text-[#111] font-medium">{session.email || session.userId}</span>
                    </div>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={handleSignOut}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-[#111] hover:border-red-400 hover:text-red-700 transition-colors"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Sign Out
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSignIn} className="space-y-3">
                    {googleAvailable && (
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={handleGoogle}
                        className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-medium text-[#111] hover:bg-[#ECECEC] disabled:opacity-50"
                      >
                        Continue with Google
                      </button>
                    )}
                    <div className="flex gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setAuthMode("magic")}
                        className={`rounded-lg px-2.5 py-1 border transition-colors ${
                          authMode === "magic"
                            ? "border-[#111] bg-[#111] text-white"
                            : "border-neutral-300 bg-white text-[#404040] hover:text-[#111]"
                        }`}
                      >
                        Magic Link (OTP)
                      </button>
                      <button
                        type="button"
                        onClick={() => setAuthMode("password")}
                        className={`rounded-lg px-2.5 py-1 border transition-colors ${
                          authMode === "password"
                            ? "border-[#111] bg-[#111] text-white"
                            : "border-neutral-300 bg-white text-[#404040] hover:text-[#111]"
                        }`}
                      >
                        Email &amp; Password
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label htmlFor="auth-email" className="sr-only">Email</label>
                      <input
                        id="auth-email"
                        type="email"
                        required
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-[#111] placeholder:text-[#636363] focus:border-[#111] focus:outline-none"
                      />
                      {authMode === "password" && (
                        <>
                          <label htmlFor="auth-password" className="sr-only">Password</label>
                          <input
                            id="auth-password"
                            type="password"
                            required
                            minLength={8}
                            value={authPassword}
                            onChange={(e) => setAuthPassword(e.target.value)}
                            placeholder="Password (8+ chars)"
                            className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-[#111] placeholder:text-[#636363] focus:border-[#111] focus:outline-none"
                          />
                        </>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={authBusy}
                        className="rounded-lg bg-[#111] hover:bg-neutral-800 disabled:opacity-50 px-3 py-1.5 text-xs text-white transition-colors"
                      >
                        {authMode === "magic" ? "Send Magic Link" : "Sign In"}
                      </button>
                      {authMode === "password" && (
                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={handleSignUp}
                          className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-[#404040] hover:text-[#111] hover:bg-[#ECECEC] transition-colors"
                        >
                          Create Account
                        </button>
                      )}
                    </div>
                  </form>
                )}

                {authNotice && (
                  <p role="status" className="text-xs text-[#111] font-mono">
                    {authNotice}
                  </p>
                )}
              </section>

              {/* Multi-Tenant Workspaces (Authenticated) */}
              {session.authenticated && (
                <section className="rounded-2xl border border-neutral-200 bg-[#FAFAFA] p-4 space-y-3">
                  <h3 className="font-display text-sm font-semibold flex items-center gap-2 text-[#111]">
                    <Building2 className="h-4 w-4 text-[#111]" /> Isolated Tenant Workspaces
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {session.workspaces.map((ws) => (
                      <button
                        key={ws.id}
                        type="button"
                        onClick={() => {
                          onSelectWorkspace(ws.id);
                          setScope(ws.type);
                        }}
                        className={`rounded-lg border px-3 py-1.5 text-xs text-left transition-colors ${
                          ws.id === activeWorkspaceId
                            ? "border-[#111] bg-[#111] text-white"
                            : "border-neutral-300 bg-white text-[#111] hover:bg-[#ECECEC]"
                        }`}
                      >
                        <div className="font-medium">{ws.name}</div>
                        <div
                          className={`font-mono text-[10px] ${
                            ws.id === activeWorkspaceId ? "text-neutral-300" : "text-[#636363]"
                          }`}
                        >
                          {ws.type} · {ws.role}
                        </div>
                      </button>
                    ))}
                  </div>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newWsName.trim()) return;
                      const res = await onCreateWorkspace(newWsName.trim(), newWsType);
                      if (res.ok) {
                        setNewWsName("");
                        setWsNotice("Workspace created and isolated via RLS.");
                      } else {
                        setWsNotice(res.error || "Unable to create workspace.");
                      }
                    }}
                    className="flex flex-wrap gap-2 pt-1"
                  >
                    <label htmlFor="new-ws-name" className="sr-only">New workspace name</label>
                    <input
                      id="new-ws-name"
                      value={newWsName}
                      onChange={(e) => setNewWsName(e.target.value)}
                      placeholder="New workspace (e.g. IGPL Operations)"
                      className="flex-1 min-w-[180px] rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-[#111] placeholder:text-[#636363] focus:border-[#111] focus:outline-none"
                    />
                    <label htmlFor="new-ws-type" className="sr-only">Workspace type</label>
                    <select
                      id="new-ws-type"
                      value={newWsType}
                      onChange={(e) => setNewWsType(e.target.value as "personal" | "professional")}
                      className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-[#111] focus:border-[#111] focus:outline-none"
                    >
                      <option value="professional">professional</option>
                      <option value="personal">personal</option>
                    </select>
                    <button
                      type="submit"
                      className="rounded-lg bg-[#111] hover:bg-neutral-800 px-3 py-1.5 text-xs text-white transition-colors"
                    >
                      Create Workspace
                    </button>
                  </form>
                  {wsNotice && <p className="text-xs text-[#404040] font-mono">{wsNotice}</p>}
                </section>
              )}

              {/* Language & Autonomy Preferences */}
              <section className="space-y-4">
                <h2 className="font-display text-base font-semibold flex items-center gap-2 text-[#111]">
                  <SlidersHorizontal className="h-4 w-4 text-[#111]" /> Language &amp; Autonomy Preferences
                </h2>
                <div className="space-y-2">
                  <div className="text-xs text-[#404040]">Preferred Language</div>
                  <div className="flex flex-wrap gap-2">
                    {(["auto", "en", "hi", "hinglish"] as LanguageMode[]).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setLanguage(lang)}
                        className={`rounded-lg border px-3 py-1.5 text-xs uppercase font-mono transition-colors ${
                          language === lang
                            ? "border-[#111] bg-[#111] text-white"
                            : "border-neutral-300 bg-white text-[#404040] hover:text-[#111] hover:bg-[#ECECEC]"
                        }`}
                      >
                        {lang}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="text-xs text-[#404040]">
                    Autonomy Level (1 = Ask Always, 5 = Full Policy Automation)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {([1, 2, 3, 4, 5] as AutonomyLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setAutonomyLevel(lvl)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-mono transition-colors ${
                          autonomyLevel === lvl
                            ? "border-[#111] bg-[#111] text-white"
                            : "border-neutral-300 bg-white text-[#404040] hover:text-[#111] hover:bg-[#ECECEC]"
                        }`}
                      >
                        Level {lvl}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {/* Recent Audit Log Feed (Authenticated) */}
              {session.authenticated && (
                <section className="rounded-2xl border border-neutral-200 bg-[#FAFAFA] p-4 space-y-2">
                  <h3 className="font-display text-sm font-semibold text-[#111]">Recent Security Audit Trail</h3>
                  {auditLogs.length === 0 ? (
                    <p className="text-xs text-[#636363]">No recorded workspace audit events yet.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                      {auditLogs.slice(0, 10).map((log) => (
                        <div
                          key={log.id}
                          className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#636363] border-b border-neutral-200 pb-1"
                        >
                          <span className="text-[#111] font-medium">{log.action}</span>
                          <span>
                            {log.resource_type} · {new Date(log.created_at).toLocaleTimeString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {(activePanel === "tasks" || activePanel === "reports") && (
            <div className="rounded-2xl border border-neutral-200 bg-[#FAFAFA] p-5 space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-amber-800 font-semibold">
                Scheduled for Phase 8+ · Not Active Yet
              </div>
              <h2 className="font-display text-lg font-semibold text-[#111]">{currentPanelMeta?.label}</h2>
              <p className="text-xs text-[#404040] leading-relaxed max-w-xl">
                No fabricated tasks, approvals, or analytics are shown. Database tables (`projects`, `tasks`) and RLS policies are already provisioned for subsequent phases.
              </p>
            </div>
          )}
        </div>
      </div>
      )}
    </dialog>
  );
}
