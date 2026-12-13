"use client";

import React, { useEffect, useRef } from "react";
import type { CoreActivityState } from "@/types/workspace";

interface LivingCoreProps {
  state: CoreActivityState;
  expanded: boolean;
  onSingleActivate: () => void;
  onDoubleActivate: () => void;
}

export function LivingCore({
  state, expanded, onSingleActivate, onDoubleActivate,
}: LivingCoreProps) {
  const clickTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef(0);
  useEffect(() => () => {
    if (clickTimerRef.current) window.clearTimeout(clickTimerRef.current);
  }, []);

  const handleClick = () => {
    // Distinguish single click vs double click cleanly
    if (clickTimerRef.current) {
      window.clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
      return;
    }
    clickTimerRef.current = window.setTimeout(() => {
      clickTimerRef.current = null;
      onSingleActivate();
    }, 240);
  };

  const handleDoubleClick = () => {
    if (clickTimerRef.current) {
      window.clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
    onDoubleActivate();
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      e.preventDefault();
      lastTapRef.current = 0;
      handleDoubleClick();
    } else {
      lastTapRef.current = now;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && e.shiftKey) {
      e.preventDefault();
      onDoubleActivate();
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onTouchEnd={handleTouchEnd}
      onKeyDown={handleKeyDown}
      aria-expanded={expanded}
      aria-label={`JABZEN AI Core (${state}). Activate to talk, or double click or press Shift plus Enter to open workspace.`}
      className={`group relative flex items-center justify-center rounded-full cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300/70 focus-visible:ring-offset-4 focus-visible:ring-offset-white motion-safe:transition-all duration-300 ${
        expanded ? "scale-150 opacity-0 pointer-events-none" : "scale-100 opacity-100"
      }`}
    >
      <span aria-hidden="true" data-state={state} className="twin-core" />
      <span className="sr-only">
        Single click to initiate voice interaction. Double click to open JABZEN workspace.
      </span>
    </button>
  );
}
