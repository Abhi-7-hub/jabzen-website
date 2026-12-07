"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { GalaxyCanvas } from "@/components/cosmos/GalaxyCanvas";
import { LivingCore } from "@/components/cosmos/LivingCore";
import { JabzenWorkspace } from "@/components/workspace/JabzenWorkspace";
import { INITIAL_MEMORIES } from "@/lib/workspace-data";
import type {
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

export function JabzenUniverse() {
  const [coreState, setCoreState] = useState<CoreActivityState>("idle");
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [micConsentOpen, setMicConsentOpen] = useState(false);
  const [micGranted, setMicGranted] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [isSending, setIsSending] = useState(false);

  const [scope, setScope] = useState<WorkspaceScope>("personal");
  const [language, setLanguage] = useState<LanguageMode>("auto");
  const [activePanel, setActivePanel] = useState<WorkspacePanelId>("conversation");

  const [memories, setMemories] = useState<MemoryRecord[]>(INITIAL_MEMORIES);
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

  // Check real server health once workspace opens
  useEffect(() => {
    if (!workspaceOpen || aiConfigured !== null) return;
    fetch("/api/health")
      .then((res) => res.json())
      .then((data: { connections?: { aiProviderConfigured?: boolean } }) => {
        setAiConfigured(Boolean(data?.connections?.aiProviderConfigured));
      })
      .catch(() => {
        setAiConfigured(false);
      });
  }, [workspaceOpen, aiConfigured]);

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
          body: JSON.stringify({ message: trimmed, scope, language }),
        });
        const data = (await response.json()) as {
          configured?: boolean;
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
            content:
              data.reply ||
              data.message ||
              data.error ||
              `Server responded with HTTP ${response.status}.`,
            timestamp: data.reply && data.provider ? `${data.provider}` : "System Notice",
          },
        ]);
        setCoreState(response.ok ? "completed" : "attention");
      } catch {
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
    [scope, language, isSending]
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
      beginVoiceSession();
    } catch {
      setCoreState("error");
      setVoiceNotice("Microphone permission was not granted.");
      window.setTimeout(() => setCoreState("idle"), 1600);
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
        setScope={setScope}
        language={language}
        setLanguage={setLanguage}
        activePanel={activePanel}
        setActivePanel={setActivePanel}
        messages={messages}
        isSending={isSending}
        onSendMessage={handleSendMessage}
        onRequestVoice={handleSingleCoreActivate}
        onReturnToCore={() => setWorkspaceOpen(false)}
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
        onDeleteMemory={(id) => setMemories((prev) => prev.filter((m) => m.id !== id))}
        voiceNotice={voiceNotice}
        aiConfigured={aiConfigured}
      />
    </main>
  );
}
