"use client";

import React, { useEffect, useRef } from "react";

interface Star {
  x: number;
  y: number;
  z: number;
  radius: number;
  alpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  tint: string;
}

interface GalaxyCanvasProps {
  dimmed?: boolean;
}

const STAR_TINTS = [
  "241, 245, 249", // crisp white
  "191, 219, 254", // subtle cosmic blue
  "221, 214, 254", // subtle cosmic violet
];

export function GalaxyCanvas({ dimmed = false }: GalaxyCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduceMotion = motionQuery.matches;
    const handleMotionChange = () => {
      reduceMotion = motionQuery.matches;
    };
    motionQuery.addEventListener("change", handleMotionChange);

    let width = 0;
    let height = 0;
    let dpr = 1;
    let stars: Star[] = [];
    let rafId = 0;

    const initStars = () => {
      const area = width * height;
      const targetCount = Math.min(220, Math.max(70, Math.floor(area / 9500)));
      stars = Array.from({ length: targetCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        z: 0.25 + Math.random() * 0.75,
        radius: 0.45 + Math.random() * 1.25,
        alpha: 0.16 + Math.random() * 0.58,
        twinkleSpeed: 0.004 + Math.random() * 0.01,
        twinklePhase: Math.random() * Math.PI * 2,
        tint: STAR_TINTS[Math.floor(Math.random() * STAR_TINTS.length)],
      }));
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initStars();
    };

    const renderFrame = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        if (!reduceMotion) {
          s.x += 0.025 * s.z;
          s.y -= 0.014 * s.z;
          s.twinklePhase += s.twinkleSpeed;

          if (s.x > width + 8) s.x = -8;
          if (s.y < -8) s.y = height + 8;
        }

        const twinkle = reduceMotion ? 1 : 0.7 + 0.3 * Math.sin(s.twinklePhase);
        const finalAlpha = s.alpha * twinkle;

        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${s.tint}, ${finalAlpha.toFixed(3)})`;
        ctx.fill();
      }

      if (!reduceMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    resize();
    renderFrame();
    window.addEventListener("resize", resize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      motionQuery.removeEventListener("change", handleMotionChange);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 pointer-events-none cosmos-backdrop transition-opacity duration-700 ${
        dimmed ? "opacity-50" : "opacity-100"
      }`}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}
