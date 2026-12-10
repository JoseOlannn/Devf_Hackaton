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
          navy: "#1D1D1F",
          "navy-light": "#3A3A3C",
          emerald: "#007A52",
          "emerald-bright": "#00C47E",
          "emerald-soft": "#E6FAF2",
          azure: "#0088FF",
          "azure-hover": "#0071E3",
          "azure-text": "#0062CC",
          "azure-soft": "#E8F4FF",
          mist: "#B5C6D6",
          signal: "#FF6B2C",
          "signal-soft": "#FFF1EB",
          amber: "#D97706",
          "amber-soft": "#FFF7E6",
          danger: "#E12D39",
          "danger-soft": "#FEECEF",
          canvas: "#F5F7FA",
          surface: "rgba(255, 255, 255, 0.74)",
          border: "rgba(181, 198, 214, 0.48)",
          ink: "#1D1D1F",
          muted: "#6E6E73",
        },
        routix: {
          azure: "#0088FF",
          "azure-hover": "#0071E3",
          mint: "#00C47E",
          mist: "#B5C6D6",
          ink: "#1D1D1F",
          muted: "#6E6E73",
          canvas: "#F5F7FA",
        },
      },
      fontFamily: {
        display: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          "var(--font-display)",
          "system-ui",
          "sans-serif",
        ],
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Text"',
          "var(--font-sans)",
          "system-ui",
          "sans-serif",
        ],
        mono: ['"SF Mono"', "var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "0 1px 1px rgba(15, 23, 42, 0.03), 0 10px 30px -12px rgba(15, 23, 42, 0.09), inset 0 1px 0 rgba(255, 255, 255, 0.92)",
        glass: "0 2px 6px rgba(15, 23, 42, 0.04), 0 18px 40px -16px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
        "glass-sm": "0 1px 3px rgba(15, 23, 42, 0.04), 0 6px 16px -6px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.9)",
        "glass-hover": "0 4px 10px rgba(0, 122, 255, 0.08), 0 20px 44px -16px rgba(15, 23, 42, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.98)",
      },
    },
  },
  plugins: [],
};

export default config;
