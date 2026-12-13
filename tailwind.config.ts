import type { Config } from "tailwindcss";

// Preserve the existing utility scale for foregrounds and surface layers.
const ink = {
  50: "#000", 100: "#111", 200: "#222", 300: "#333", 400: "#474747",
  500: "#595959", 600: "#111", 700: "#555", 800: "#666", 900: "#777", 950: "#888",
};

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        slate: {
          ...ink, 500: "#646464", 600: "#787878", 700: "#c8c8c8",
          800: "#dedede", 900: "#f6f6f6", 950: "#fff",
        },
        indigo: ink, blue: ink, cyan: ink, sky: ink, pink: ink, yellow: ink,
        emerald: { ...ink, 300: "#126344", 400: "#126344" },
        rose: { ...ink, 300: "#a42433", 400: "#a42433", 600: "#921628" },
        red: ink, amber: ink,
        obsidian: "#050811",
        midnight: "#0A1120",
        navy: "#0F182D",
        electric: "#2563EB",
        cyanpulse: "#06B6D4",
        ice: "#F1F5F9",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-space-grotesk)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "monospace"],
      },
      boxShadow: {
        panel: "0 1px 0 0 rgba(148, 163, 184, 0.08), 0 12px 32px -12px rgba(0, 0, 0, 0.7)",
        core: "0 0 40px -10px rgba(6, 182, 212, 0.35)",
      },
    },
  },
  plugins: [],
};

export default config;
