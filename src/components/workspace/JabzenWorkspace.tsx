"use client";

import React, { useState } from "react";
import {
  ArrowUp,
  BrainCircuit,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Layers,
  Mic,
  MicOff,
  Minimize2,
  Plus,
  Shield,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { JabzenLogo } from "@/components/brand/JabzenLogo";
import { CONTEXTUAL_PANELS, PORTFOLIO_DATA } from "@/lib/workspace-data";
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

interface JabzenWorkspaceProps {
  open: boolean;
  coreState: CoreActivityState;
  setCoreState: (s: CoreActivityState) => void;
  scope: WorkspaceScope;
  setScope: (s: WorkspaceScope) => void;
  language: LanguageMode;
  setLanguage: (l: LanguageMode) => void;
  autonomyLevel: AutonomyLevel;
  setAutonomyLevel: (lvl: AutonomyLevel) => void;
  activePanel: WorkspacePanelId;
  setActivePanel: (p: WorkspacePanelId) => void;
  messages: ChatTurn[];
  onSendMessage: (text: string) => void;
  onRequestVoice: () => void;
  onReturnToCore: () => void;
  tasks: TaskRecord[];
  onToggleTask: (id: string) => void;
  onAddTask: (title: string) => void;
  approvals: ApprovalRecord[];
  onUpdateApproval: (id: string, status: ApprovalRecord["status"]) => void;
  memories: MemoryRecord[];
  onAddMemory: (title: string, content: string, category: MemoryRecord["category"]) => void;
  onConfirmMemory: (id: string) => void;
  onDeleteMemory: (id: string) => void;
  voiceNotice: string | null;
}

export function JabzenWorkspace({
  open,
  coreState,
  setCoreState,
  scope,
  setScope,
  language,
  setLanguage,
  autonomyLevel,
  setAutonomyLevel,
  activePanel,
  setActivePanel,
  messages,
  onSendMessage,
  onRequestVoice,
  onReturnToCore,
  tasks,
  onToggleTask,
  onAddTask,
  approvals,
  onUpdateApproval,
  memories,
  onAddMemory,
  onConfirmMemory,
  onDeleteMemory,
  voiceNotice,
}: JabzenWorkspaceProps) {
  const [input, setInput] = useState("");
  const [moduleTrayOpen, setModuleTrayOpen] = useState(false);
  const [newTask, setNewTask] = useState("");
  const [memTitle, setMemTitle] = useState("");
  const [memContent, setMemContent] = useState("");
  const [memCat, setMemCat] = useState<MemoryRecord["category"]>("personal");

  if (!open) return null;

  const currentPanelMeta = CONTEXTUAL_PANELS.find((p) => p.id === activePanel);
  const igpl = PORTFOLIO_DATA.featuredCaseStudy;
  const brands = PORTFOLIO_DATA.brandsAndCollaborations;

  const exportMemories = () => {
    const blob = new Blob([JSON.stringify(memories, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "jabzen-memory-export.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="JABZEN Workspace"
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-6 animate-[fadeIn_320ms_ease-out]"
    >
      <div className="glass-surface w-full max-w-4xl h-[90vh] max-h-[820px] rounded-3xl flex flex-col overflow-hidden shadow-2xl">
        {/* Minimal Top Header */}
        <header className="px-4 sm:px-6 h-14 border-b border-slate-800/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <JabzenLogo size={26} showWordmark />
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-indigo-400/20 bg-indigo-500/10 px-2.5 py-0.5 font-mono text-[10px] text-indigo-200 uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-300" />
              {coreState}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Personal vs Professional Scope Toggle */}
            <div className="hidden sm:flex rounded-full border border-slate-800 bg-[#050814] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setScope("personal")}
                className={`rounded-full px-2.5 py-1 transition-colors ${
                  scope === "personal" ? "bg-indigo-600/30 text-indigo-100" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Personal
              </button>
              <button
                type="button"
                onClick={() => setScope("professional")}
                className={`rounded-full px-2.5 py-1 transition-colors ${
                  scope === "professional"
                    ? "bg-indigo-600/30 text-indigo-100"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Professional · IGPL
              </button>
            </div>

            {/* Progressive Module Launcher */}
            <button
              type="button"
              onClick={() => setModuleTrayOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/80 px-3 py-1.5 text-xs text-slate-200 hover:border-indigo-400/40 transition-colors"
            >
              <Layers className="h-3.5 w-3.5 text-indigo-300" />
              <span>{currentPanelMeta?.label || "Modules"}</span>
            </button>

            {/* Return to Core */}
            <button
              type="button"
              onClick={onReturnToCore}
              title="Return to Galaxy Core (Esc)"
              aria-label="Return to Galaxy Core"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/80 px-3 py-1.5 text-xs text-slate-300 hover:text-white hover:border-indigo-400/40 transition-colors"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Core</span>
            </button>
          </div>
        </header>

        {/* On-Demand Contextual Module Drawer */}
        {moduleTrayOpen && (
          <div className="border-b border-slate-800/80 bg-[#040712]/95 px-4 sm:px-6 py-3 shrink-0">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                Contextual Modules (Progressive Disclosure)
              </span>
              <button
                type="button"
                onClick={() => setModuleTrayOpen(false)}
                className="text-slate-500 hover:text-slate-300"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CONTEXTUAL_PANELS.map((panel) => (
                <button
                  key={panel.id}
                  type="button"
                  onClick={() => {
                    setActivePanel(panel.id);
                    setModuleTrayOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs border transition-colors ${
                    activePanel === panel.id
                      ? "border-indigo-400/40 bg-indigo-500/20 text-indigo-100"
                      : "border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <span>{panel.label}</span>
                  {panel.phaseLabel && (
                    <span className="font-mono text-[9px] text-slate-500">{panel.phaseLabel}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Active Contextual Surface */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
          {/* 1. Primary AI Conversation View */}
          {activePanel === "conversation" && (
            <div className="h-full flex flex-col justify-between gap-4">
              <div className="space-y-3 overflow-y-auto pr-1">
                <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                  <span>
                    SCOPE: {scope === "personal" ? "Personal Intelligence" : "Professional · IGPL"}
                  </span>
                  <span>Phase 1–3 Shell · Local Grounded Context</span>
                </div>

                {messages.map((turn) => (
                  <div
                    key={turn.id}
                    className={`rounded-2xl px-4 py-3 text-sm leading-relaxed max-w-[88%] ${
                      turn.role === "user"
                        ? "ml-auto bg-indigo-600/20 border border-indigo-400/30 text-slate-100"
                        : "mr-auto bg-slate-900/75 border border-slate-800/90 text-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 mb-1 font-mono text-[10px] text-slate-400">
                      <span>{turn.role === "user" ? "You" : "JABZEN"}</span>
                      <span>
                        {turn.isPreview ? "Preview Context · " : ""}
                        {turn.timestamp}
                      </span>
                    </div>
                    <p className="whitespace-pre-line">{turn.content}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-800/60">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "IGPL ke 11 franchises batao",
                    "Pending tasks aur approvals check kro",
                    "Switch to projects",
                  ].map((hint) => (
                    <button
                      key={hint}
                      type="button"
                      onClick={() => {
                        if (hint === "Switch to projects") setActivePanel("projects");
                        else onSendMessage(hint);
                      }}
                      className="rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-1 text-[11px] text-slate-300 hover:border-indigo-400/35 hover:text-indigo-200 transition-colors"
                    >
                      {hint}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!input.trim()) return;
                    onSendMessage(input);
                    setInput("");
                  }}
                  className="flex items-center gap-2 rounded-2xl border border-slate-700/80 bg-[#040712] px-3 py-2 focus-within:border-indigo-400/50 transition-colors"
                >
                  <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Communicate naturally in English, Hindi, or Hinglish..."
                    className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={onRequestVoice}
                    aria-label="Voice interaction"
                    className={`rounded-xl p-2 border transition-colors ${
                      coreState === "listening"
                        ? "border-sky-400/50 bg-sky-500/20 text-sky-200"
                        : "border-slate-800 bg-slate-900 text-slate-300 hover:border-indigo-400/40"
                    }`}
                  >
                    {coreState === "listening" ? (
                      <MicOff className="h-4 w-4" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="submit"
                    aria-label="Send message"
                    className="rounded-xl bg-indigo-600 hover:bg-indigo-500 p-2 text-white transition-colors"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                </form>

                {voiceNotice && (
                  <p className="font-mono text-[11px] text-amber-300/90">{voiceNotice}</p>
                )}
              </div>
            </div>
          )}

          {/* 2. Personal Tasks */}
          {activePanel === "tasks" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold">Tasks (Session Preview)</h2>
                <span className="font-mono text-[10px] text-slate-400">
                  Verified completion requires user confirmation
                </span>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newTask.trim()) return;
                  onAddTask(newTask);
                  setNewTask("");
                }}
                className="flex gap-2"
              >
                <input
                  value={newTask}
                  onChange={(e) => setNewTask(e.target.value)}
                  placeholder="Add task..."
                  className="flex-1 rounded-xl border border-slate-800 bg-[#040712] px-3 py-2 text-xs text-slate-100 focus:border-indigo-400/50 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-indigo-600/30 border border-indigo-400/30 px-3 py-2 text-xs text-indigo-100"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </form>
              <div className="space-y-2">
                {tasks.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/55 p-3 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(t.id)}
                      className="flex items-center gap-2.5 text-left"
                    >
                      <CheckCircle2
                        className={`h-4 w-4 ${
                          t.status === "completed" ? "text-emerald-400" : "text-slate-500"
                        }`}
                      />
                      <div>
                        <div
                          className={`text-xs font-medium ${
                            t.status === "completed" ? "line-through text-slate-500" : "text-slate-100"
                          }`}
                        >
                          {t.title}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {t.project} · {t.verifiedBy}
                        </div>
                      </div>
                    </button>
                    <span className="font-mono text-[10px] text-slate-500 uppercase">{t.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. Projects (Real Preserved IGPL & Portfolio Data) */}
          {activePanel === "projects" && (
            <div className="space-y-5">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-indigo-300">
                  Preserved Portfolio Dataset · portfolio-data.json
                </div>
                <h2 className="font-display text-xl font-semibold mt-1">{igpl.title}</h2>
                <p className="text-xs text-slate-400 mt-1">{igpl.subtitle}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {igpl.franchiseAccounts.map((f) => (
                  <a
                    key={f.handle}
                    href={f.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 flex items-center justify-between gap-2 hover:border-indigo-400/40 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-8 w-8 rounded-lg flex items-center justify-center font-mono text-[11px] font-bold text-white shrink-0"
                        style={{ backgroundColor: f.color }}
                      >
                        {f.initials}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-100 truncate">{f.name}</div>
                        <div className="font-mono text-[10px] text-slate-400 truncate">{f.handle}</div>
                      </div>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                  </a>
                ))}
              </div>
              <div>
                <h3 className="font-display text-sm font-semibold mb-2">
                  Preserved Brands ({brands.length})
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {brands.map((b) => (
                    <div
                      key={b.name}
                      className="rounded-xl border border-slate-800 bg-slate-900/50 p-2.5 flex flex-col items-center gap-1.5 text-center"
                    >
                      <img
                        src={`/${b.logo}`}
                        alt={b.name}
                        className="h-9 w-9 object-contain rounded bg-black/50 p-0.5"
                      />
                      <span className="text-[11px] text-slate-200">{b.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 4. Approvals */}
          {activePanel === "approvals" && (
            <div className="space-y-3">
              <h2 className="font-display text-lg font-semibold">Pending Approvals (Preview)</h2>
              {approvals.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/55 p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-medium text-slate-100">{a.title}</div>
                    <div className="text-[11px] text-slate-400">
                      {a.workspace} · {a.requestedBy}
                    </div>
                  </div>
                  {a.status === "pending" ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onUpdateApproval(a.id, "approved")}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600/30 border border-indigo-400/30 px-2.5 py-1 text-xs text-indigo-100"
                      >
                        <Check className="h-3 w-3" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateApproval(a.id, "revision_requested")}
                        className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300"
                      >
                        Revision
                      </button>
                    </div>
                  ) : (
                    <span className="font-mono text-[10px] uppercase text-indigo-300">
                      {a.status.replace("_", " ")}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* 5. User-Controlled AI Memory */}
          {activePanel === "memory" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold flex items-center gap-2">
                    <BrainCircuit className="h-4 w-4 text-indigo-300" /> AI Memory Control
                  </h2>
                  <p className="text-xs text-slate-400">
                    Review, confirm, export, or delete memories. Confirmed facts are separated from AI inferences.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={exportMemories}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-indigo-400/40"
                >
                  <Download className="h-3.5 w-3.5" /> Export JSON
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!memTitle.trim() || !memContent.trim()) return;
                  onAddMemory(memTitle, memContent, memCat);
                  setMemTitle("");
                  setMemContent("");
                }}
                className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 space-y-2"
              >
                <div className="flex flex-wrap gap-2">
                  <input
                    value={memTitle}
                    onChange={(e) => setMemTitle(e.target.value)}
                    placeholder="Memory title..."
                    className="flex-1 min-w-[160px] rounded-lg border border-slate-800 bg-[#040712] px-2.5 py-1.5 text-xs text-slate-100"
                  />
                  <select
                    value={memCat}
                    onChange={(e) => setMemCat(e.target.value as MemoryRecord["category"])}
                    className="rounded-lg border border-slate-800 bg-[#040712] px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    <option value="personal">personal</option>
                    <option value="professional">professional</option>
                    <option value="project">project</option>
                    <option value="brand">brand</option>
                    <option value="preference">preference</option>
                    <option value="decision">decision</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    value={memContent}
                    onChange={(e) => setMemContent(e.target.value)}
                    placeholder="Fact or preference to remember..."
                    className="flex-1 rounded-lg border border-slate-800 bg-[#040712] px-2.5 py-1.5 text-xs text-slate-100"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-indigo-600/30 border border-indigo-400/30 px-3 py-1.5 text-xs text-indigo-100"
                  >
                    Save
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {memories.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/55 p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-indigo-200">{m.title}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] uppercase text-slate-400">
                          {m.category}
                        </span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] text-slate-300">
                          {m.confirmationStatus} · {(m.confidence * 100).toFixed(0)}%
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {m.confirmationStatus !== "confirmed" && (
                          <button
                            type="button"
                            onClick={() => onConfirmMemory(m.id)}
                            className="text-emerald-300 hover:underline font-mono text-[10px]"
                          >
                            Confirm
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteMemory(m.id)}
                          aria-label={`Delete ${m.title}`}
                          className="text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-slate-300">{m.content}</p>
                    <div className="font-mono text-[10px] text-slate-500">
                      Source: {m.source} · Owner: {m.ownership} · {m.retentionPolicy}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. Automation & Autonomy Levels */}
          {activePanel === "automation" && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold flex items-center gap-2">
                <Shield className="h-4 w-4 text-indigo-300" /> Autonomy Levels (1–5)
              </h2>
              <div className="space-y-2">
                {[
                  { lvl: 1 as AutonomyLevel, label: "Level 1: Observe and inform" },
                  { lvl: 2 as AutonomyLevel, label: "Level 2: Analyze and recommend" },
                  { lvl: 3 as AutonomyLevel, label: "Level 3: Prepare actions for approval" },
                  { lvl: 4 as AutonomyLevel, label: "Level 4: Execute explicitly authorized workflows" },
                  { lvl: 5 as AutonomyLevel, label: "Level 5: Scoped pre-approved recurring workflows + audit log" },
                ].map((item) => (
                  <button
                    key={item.lvl}
                    type="button"
                    onClick={() => setAutonomyLevel(item.lvl)}
                    className={`w-full text-left rounded-xl border p-3 text-xs transition-colors ${
                      autonomyLevel === item.lvl
                        ? "border-indigo-400/45 bg-indigo-500/15 text-indigo-100"
                        : "border-slate-800 bg-slate-900/50 text-slate-300"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 7. Settings & Core State Diagnostics */}
          {activePanel === "settings" && (
            <div className="space-y-5">
              <h2 className="font-display text-lg font-semibold flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-indigo-300" /> Preferences &amp; Core States
              </h2>
              <div className="space-y-2">
                <div className="text-xs text-slate-400">Communication Language</div>
                <div className="flex flex-wrap gap-2">
                  {(["auto", "en", "hi", "hinglish"] as LanguageMode[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setLanguage(lang)}
                      className={`rounded-lg border px-3 py-1.5 text-xs uppercase font-mono ${
                        language === lang
                          ? "border-indigo-400/45 bg-indigo-500/20 text-indigo-100"
                          : "border-slate-800 bg-slate-900 text-slate-400"
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs text-slate-400">
                  Test Living Core Visual States (Phase 2 Diagnostics — return to Core to observe)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      "idle",
                      "listening",
                      "thinking",
                      "speaking",
                      "executing",
                      "completed",
                      "attention",
                      "error",
                      "offline",
                    ] as CoreActivityState[]
                  ).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setCoreState(st)}
                      className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] uppercase ${
                        coreState === st
                          ? "border-indigo-400/50 bg-indigo-500/20 text-indigo-100"
                          : "border-slate-800 bg-slate-900 text-slate-400"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 8. Honest Phased Scaffolds (Team, Content, Calendar, Reports, Integrations) */}
          {["team", "content", "calendar", "reports", "integrations"].includes(activePanel) && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-amber-300">
                {currentPanelMeta?.phaseLabel || "Upcoming Phase"} · Not Active in MVP Shell
              </div>
              <h2 className="font-display text-lg font-semibold">{currentPanelMeta?.label}</h2>
              <p className="text-xs text-slate-400 leading-relaxed max-w-xl">
                {activePanel === "reports"
                  ? "No fabricated analytics are displayed. Real performance reports and project metrics will populate once PostgreSQL, verified task evidence, and approved platform integrations are connected."
                  : "This module is structurally wired into JABZEN's progressive workspace and awaits the PostgreSQL + Auth + server integration phases defined in docs/DEVELOPMENT_ROADMAP.md."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
