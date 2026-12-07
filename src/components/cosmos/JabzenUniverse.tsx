"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { GalaxyCanvas } from "@/components/cosmos/GalaxyCanvas";
import { LivingCore } from "@/components/cosmos/LivingCore";
import { JabzenWorkspace } from "@/components/workspace/JabzenWorkspace";
import {
  INITIAL_DEMO_APPROVALS,
  INITIAL_DEMO_TASKS,
  INITIAL_MEMORIES,
  PORTFOLIO_DATA,
} from "@/lib/workspace-data";
import type {
  ApprovalRecord,
  AutonomyLevel,
  ChatTurn,
  CoreActivityState,
  LanguageMode,
  MemoryRecord,
  TaskRecord,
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

function generateLocalGroundedReply(
  prompt: string,
  scope: WorkspaceScope,
  lang: LanguageMode,
  tasks: TaskRecord[],
  approvals: ApprovalRecord[]
): string {
  const q = prompt.toLowerCase();
  const igpl = PORTFOLIO_DATA.featuredCaseStudy;

  if (q.includes("igpl") || q.includes("franchise") || q.includes("golf")) {
    const handles = igpl.franchiseAccounts
      .map((f) => `• ${f.name} (${f.handle})`)
      .join("\n");
    return `IGPL Case Study (${igpl.accountsManaged}):\n${handles}\n\n[Local portfolio-data.json context — live LLM API connects in Phase 5]`;
  }

  if (q.includes("task") || q.includes("approval") || q.includes("pending")) {
    const openCount = tasks.filter((t) => t.status !== "completed").length;
    const pendingCount = approvals.filter((a) => a.status === "pending").length;
    return `Current session state (${scope}): ${openCount} open task(s) and ${pendingCount} pending approval(s). Open the Tasks or Approvals contextual module to inspect or update them.`;
  }

  if (q.includes("brand") || q.includes("client")) {
    const brandList = PORTFOLIO_DATA.brandsAndCollaborations.map((b) => b.name).join(", ");
    return `Preserved brands (${PORTFOLIO_DATA.brandsAndCollaborations.length}): ${brandList}.`;
  }

  if (lang === "hi" || lang === "hinglish" || q.includes("kro") || q.includes("batao") || q.includes("hai")) {
    return `Samajh gaya ("${prompt}"). Abhi JABZEN Phase 1–3 shell me local portfolio aur session context par kaam kar raha hai. Phase 5 me server-side AI model connect hone par full reasoning aur execution active ho jayega.`;
  }

  return `Understood ("${prompt}"). JABZEN is running in the Phase 1–3 visual shell with local ${scope} context. Full server-side AI reasoning activates in Phase 5.`;
}

export function JabzenUniverse() {
  const [coreState, setCoreState] = useState<CoreActivityState>("idle");
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [micConsentPrompt, setMicConsentPrompt] = useState(false);
  const [micGranted, setMicGranted] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const [scope, setScope] = useState<WorkspaceScope>("personal");
  const [language, setLanguage] = useState<LanguageMode>("auto");
  const [autonomyLevel, setAutonomyLevel] = useState<AutonomyLevel>(3);
  const [activePanel, setActivePanel] = useState<WorkspacePanelId>("conversation");

  const [tasks, setTasks] = useState<TaskRecord[]>(INITIAL_DEMO_TASKS);
  const [approvals, setApprovals] = useState<ApprovalRecord[]>(INITIAL_DEMO_APPROVALS);
  const [memories, setMemories] = useState<MemoryRecord[]>(INITIAL_MEMORIES);
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: "init-1",
      role: "assistant",
      content:
        "JABZEN AI online. Preserved IGPL & brand portfolio context loaded. Communicate naturally in English, Hindi, or Hinglish.",
      timestamp: "Ready",
      isPreview: true,
    },
  ]);

  const recognitionRef = useRef<SpeechRecLike | null>(null);

  useEffect(() => {
    const syncOnline = () => {
      if (!navigator.onLine) setCoreState("offline");
      else if (coreState === "offline") setCoreState("idle");
    };
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, [coreState]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (micConsentPrompt) setMicConsentPrompt(false);
        else if (workspaceOpen) setWorkspaceOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [workspaceOpen, micConsentPrompt]);

  const handleSendMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: "user", content: trimmed, timestamp: "Now" },
      ]);
      setCoreState("thinking");

      window.setTimeout(() => {
        const reply = generateLocalGroundedReply(trimmed, scope, language, tasks, approvals);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            content: reply,
            timestamp: "Local",
            isPreview: true,
          },
        ]);
        setCoreState("completed");
        window.setTimeout(() => setCoreState("idle"), 1100);
      }, 380);
    },
    [scope, language, tasks, approvals]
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
      setVoiceNotice("Browser SpeechRecognition unavailable here. Double-click the core to type in the workspace.");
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
        handleSendMessage(transcript);
      } else {
        setCoreState("idle");
      }
    };

    rec.onerror = () => {
      setCoreState("error");
      setVoiceNotice("Microphone permission denied or voice input failed.");
      window.setTimeout(() => setCoreState("idle"), 1800);
    };

    rec.onend = () => {
      setCoreState((prev) => (prev === "listening" ? "idle" : prev));
    };

    setCoreState("listening");
    rec.start();
  }, [coreState, language, handleSendMessage]);

  const handleSingleCoreActivate = () => {
    if (!micGranted) {
      setMicConsentPrompt(true);
      return;
    }
    beginVoiceSession();
  };

  const handleGrantMic = async () => {
    setMicConsentPrompt(false);
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      }
      setMicGranted(true);
      beginVoiceSession();
    } catch {
      setCoreState("error");
      setVoiceNotice("Microphone permission was not granted.");
      window.setTimeout(() => setCoreState("idle"), 1800);
    }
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
            setMicConsentPrompt(false);
            setWorkspaceOpen(true);
          }}
        />
      </div>

      {/* Explicit Consent-First Microphone Dialog (appears ONLY on single-click if consent not yet granted) */}
      {micConsentPrompt && !workspaceOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Microphone permission consent"
          className="fixed inset-0 z-20 flex items-end sm:items-center justify-center p-6 bg-black/45 backdrop-blur-sm"
          onClick={() => setMicConsentPrompt(false)}
        >
          <div
            className="glass-surface max-w-sm w-full rounded-2xl p-5 space-y-3 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-sm font-medium text-slate-100">
              Enable Voice Interaction?
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              JABZEN never activates your microphone without explicit permission. Audio stays local to your browser voice session.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleGrantMic}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-1.5 text-xs font-medium text-white transition-colors"
              >
                Allow Voice
              </button>
              <button
                type="button"
                onClick={() => {
                  setMicConsentPrompt(false);
                  setWorkspaceOpen(true);
                }}
                className="rounded-xl border border-slate-700 px-4 py-1.5 text-xs text-slate-300 hover:border-slate-600 transition-colors"
              >
                Open Text Workspace
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Progressive Workspace (hidden until double-click / explicit expansion) */}
      <JabzenWorkspace
        open={workspaceOpen}
        coreState={coreState}
        setCoreState={setCoreState}
        scope={scope}
        setScope={setScope}
        language={language}
        setLanguage={setLanguage}
        autonomyLevel={autonomyLevel}
        setAutonomyLevel={setAutonomyLevel}
        activePanel={activePanel}
        setActivePanel={setActivePanel}
        messages={messages}
        onSendMessage={handleSendMessage}
        onRequestVoice={handleSingleCoreActivate}
        onReturnToCore={() => setWorkspaceOpen(false)}
        tasks={tasks}
        onToggleTask={(id) =>
          setTasks((prev) =>
            prev.map((t) =>
              t.id === id
                ? {
                    ...t,
                    status: t.status === "completed" ? "open" : "completed",
                    verifiedBy:
                      t.status === "completed" ? "Pending user confirmation" : "Confirmed by user",
                  }
                : t
            )
          )
        }
        onAddTask={(title) =>
          setTasks((prev) => [
            {
              id: `t-${Date.now()}`,
              title,
              project: scope === "personal" ? "Personal" : "IGPL League Ops",
              owner: "You",
              status: "open",
              verifiedBy: "Pending user confirmation",
              isDemo: true,
            },
            ...prev,
          ])
        }
        approvals={approvals}
        onUpdateApproval={(id, status) =>
          setApprovals((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)))
        }
        memories={memories}
        onAddMemory={(title, content, category) =>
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
          ])
        }
        onConfirmMemory={(id) =>
          setMemories((prev) =>
            prev.map((m) =>
              m.id === id ? { ...m, confirmationStatus: "confirmed", confidence: 1.0 } : m
            )
          )
        }
        onDeleteMemory={(id) => setMemories((prev) => prev.filter((m) => m.id !== id))}
        voiceNotice={voiceNotice}
      />
    </main>
  );
}
