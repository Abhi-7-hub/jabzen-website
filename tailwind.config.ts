import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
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
