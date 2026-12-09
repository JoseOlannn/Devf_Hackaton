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
        traxion: {
          navy: "#0B1F3A",
          "navy-light": "#143056",
          emerald: "#006847",
          "emerald-soft": "#E6F4EE",
          signal: "#E05A1E",
          "signal-soft": "#FFF0E9",
          amber: "#C97A00",
          "amber-soft": "#FFF7E6",
          danger: "#B91C1C",
          "danger-soft": "#FEE2E2",
          canvas: "#F4F6F9",
          surface: "#FFFFFF",
          border: "#DDE3EC",
          ink: "#0F172A",
          muted: "#526277",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(11, 31, 58, 0.05), 0 4px 12px rgba(11, 31, 58, 0.04)",
      },
    },
  },
  plugins: [],
};

export default config;
