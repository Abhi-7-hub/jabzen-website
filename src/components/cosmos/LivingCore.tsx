"use client";

import React, { useEffect, useRef } from "react";
import type { CoreActivityState } from "@/types/workspace";

interface LivingCoreProps {
  state: CoreActivityState;
  expanded: boolean;
  onSingleActivate: () => void;
  onDoubleActivate: () => void;
}

interface CoreParticle {
  angle: number;
  radius: number;
  speed: number;
  size: number;
  opacity: number;
  layer: number;
  hue: "blue" | "violet" | "white";
}

const STATE_PALETTES: Record<
  CoreActivityState,
  { primary: string; secondary: string; glow: string; speedMul: number; radiusMul: number }
> = {
  idle: {
    primary: "96, 165, 250",
    secondary: "167, 139, 250",
    glow: "rgba(96, 165, 250, 0.22)",
    speedMul: 1,
    radiusMul: 1,
  },
  listening: {
    primary: "125, 211, 252",
    secondary: "196, 181, 253",
    glow: "rgba(125, 211, 252, 0.34)",
    speedMul: 1.55,
    radiusMul: 1.16,
  },
  thinking: {
    primary: "147, 197, 253",
    secondary: "139, 92, 246",
    glow: "rgba(139, 92, 246, 0.32)",
    speedMul: 2.3,
    radiusMul: 0.86,
  },
  speaking: {
    primary: "165, 243, 252",
    secondary: "96, 165, 250",
    glow: "rgba(165, 243, 252, 0.36)",
    speedMul: 1.8,
    radiusMul: 1.12,
  },
  executing: {
    primary: "59, 130, 246",
    secondary: "167, 139, 250",
    glow: "rgba(59, 130, 246, 0.32)",
    speedMul: 2.1,
    radiusMul: 1.05,
  },
  completed: {
    primary: "191, 219, 254",
    secondary: "248, 250, 252",
    glow: "rgba(191, 219, 254, 0.35)",
    speedMul: 1.15,
    radiusMul: 1.08,
  },
  attention: {
    primary: "196, 181, 253",
    secondary: "251, 191, 36",
    glow: "rgba(196, 181, 253, 0.28)",
    speedMul: 1.35,
    radiusMul: 1.06,
  },
  error: {
    primary: "248, 113, 113",
    secondary: "251, 146, 60",
    glow: "rgba(248, 113, 113, 0.25)",
    speedMul: 0.8,
    radiusMul: 0.94,
  },
  offline: {
    primary: "100, 116, 139",
    secondary: "71, 85, 105",
    glow: "rgba(100, 116, 139, 0.1)",
    speedMul: 0.25,
    radiusMul: 0.84,
  },
};

export function LivingCore({
  state,
  expanded,
  onSingleActivate,
  onDoubleActivate,
}: LivingCoreProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<CoreActivityState>(state);
  const clickTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<number>(0);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduceMotion = motionQuery.matches;
    const onMotionChange = () => {
      reduceMotion = motionQuery.matches;
    };
    motionQuery.addEventListener("change", onMotionChange);

    const size = 260;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const particles: CoreParticle[] = Array.from({ length: 64 }, (_, idx) => {
      const hues: CoreParticle["hue"][] = ["blue", "violet", "white"];
      return {
        angle: (idx / 64) * Math.PI * 2 + Math.random() * 0.4,
        radius: 18 + (idx % 5) * 11 + Math.random() * 8,
        speed: (idx % 2 === 0 ? 1 : -1) * (0.0035 + Math.random() * 0.006),
        size: 0.9 + Math.random() * 1.6,
        opacity: 0.28 + Math.random() * 0.62,
        layer: idx % 3,
        hue: hues[idx % 3],
      };
    });

    let phase = 0;
    let rafId = 0;

    const draw = () => {
      const current = stateRef.current;
      const palette = STATE_PALETTES[current];
      const cx = size / 2;
      const cy = size / 2;

      ctx.clearRect(0, 0, size, size);

      if (!reduceMotion) {
        phase += 0.024 * palette.speedMul;
      }

      const breath = reduceMotion
        ? 1
        : current === "speaking"
        ? 1 + 0.1 * Math.sin(phase * 3.1) + 0.05 * Math.cos(phase * 5.2)
        : 1 + 0.055 * Math.sin(phase);

      // Soft outer cosmic halo
      const haloRadius = 86 * palette.radiusMul * breath;
      const haloGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, haloRadius);
      haloGrad.addColorStop(0, palette.glow);
      haloGrad.addColorStop(0.55, "rgba(76, 29, 149, 0.07)");
      haloGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, haloRadius, 0, Math.PI * 2);
      ctx.fill();

      // Subtle listening / speaking energy waves
      if ((current === "listening" || current === "speaking") && !reduceMotion) {
        for (let w = 0; w < 2; w++) {
          const waveProgress = ((phase * 0.35 + w * 0.5) % 1);
          const waveR = 26 + waveProgress * 76;
          const waveAlpha = (1 - waveProgress) * 0.28;
          ctx.beginPath();
          ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${palette.primary}, ${waveAlpha.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // Compute particle positions & subtle intelligence filaments
      const coords: { x: number; y: number; p: CoreParticle }[] = [];
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!reduceMotion) {
          p.angle += p.speed * palette.speedMul;
        }
        const orbitTilt = p.layer === 0 ? 0.72 : p.layer === 1 ? 0.88 : 1;
        const dynamicR =
          p.radius *
          palette.radiusMul *
          breath *
          (current === "thinking" ? 0.85 + 0.15 * Math.cos(phase + i * 0.2) : 1);

        const x = cx + Math.cos(p.angle) * dynamicR;
        const y = cy + Math.sin(p.angle) * dynamicR * orbitTilt;
        coords.push({ x, y, p });
      }

      // Connect nearby particles into delicate neural filaments
      for (let i = 0; i < coords.length; i += 2) {
        const a = coords[i];
        for (let j = i + 1; j < Math.min(i + 8, coords.length); j++) {
          const b = coords[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 34) {
            const lineAlpha = (1 - dist / 34) * (current === "offline" ? 0.08 : 0.22);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(${palette.primary}, ${lineAlpha.toFixed(3)})`;
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
        }
      }

      // Draw orbiting cosmic particles
      for (let i = 0; i < coords.length; i++) {
        const { x, y, p } = coords[i];
        const color =
          p.hue === "white"
            ? "248, 250, 252"
            : p.hue === "violet"
            ? palette.secondary
            : palette.primary;
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${color}, ${(
          p.opacity * (current === "offline" ? 0.4 : 0.9)
        ).toFixed(3)})`;
        ctx.fill();
      }

      // Luminous central intelligence nucleus
      const coreR = 12 * breath;
      const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 2.1);
      coreGrad.addColorStop(
        0,
        current === "offline" ? "rgba(148, 163, 184, 0.5)" : "rgba(255, 255, 255, 0.95)"
      );
      coreGrad.addColorStop(0.35, `rgba(${palette.primary}, 0.72)`);
      coreGrad.addColorStop(0.7, `rgba(${palette.secondary}, 0.22)`);
      coreGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR * 2.1, 0, Math.PI * 2);
      ctx.fill();

      if (!reduceMotion) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      window.cancelAnimationFrame(rafId);
      motionQuery.removeEventListener("change", onMotionChange);
      if (clickTimerRef.current) window.clearTimeout(clickTimerRef.current);
    };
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
      handleDoubleActivate();
    } else {
      lastTapRef.current = now;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && e.shiftKey) {
      e.preventDefault();
      onDoubleActivate();
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSingleActivate();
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
      aria-label={`JABZEN AI Core (${state}). Single click or press Space to talk. Double click or press Shift plus Enter to open workspace.`}
      className={`group relative flex items-center justify-center rounded-full cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300/60 focus-visible:ring-offset-4 focus-visible:ring-offset-[#03050b] transition-all duration-700 ${
        expanded ? "scale-150 opacity-0 pointer-events-none" : "scale-100 opacity-100"
      }`}
    >
      <canvas
        ref={canvasRef}
        className="w-[240px] h-[240px] sm:w-[260px] sm:h-[260px] block"
      />
      <span className="sr-only">
        Single click to initiate voice interaction. Double click to open JABZEN workspace.
      </span>
    </button>
  );
}
