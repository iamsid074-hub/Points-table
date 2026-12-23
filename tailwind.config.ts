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
        navy: {
          950: "#FFFFFF",
          900: "#FAF8FF",
          850: "#F5F3FF",
          800: "#EDE9FE",
          750: "#E4DCFD",
          700: "#D8CCFC",
        },
        accent: {
          DEFAULT: "#7C3AED",
          hover: "#6D28D9",
          muted: "rgba(124, 58, 237, 0.10)",
          border: "rgba(124, 58, 237, 0.30)",
        },
        ok: {
          DEFAULT: "#059669",
          muted: "rgba(5, 150, 105, 0.10)",
          border: "rgba(5, 150, 105, 0.28)",
        },
        warn: {
          DEFAULT: "#D97706",
          muted: "rgba(217, 119, 6, 0.10)",
          border: "rgba(217, 119, 6, 0.28)",
        },
        bad: {
          DEFAULT: "#DC2626",
          muted: "rgba(220, 38, 38, 0.10)",
          border: "rgba(220, 38, 38, 0.28)",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: {
        card: "14px",
        panel: "18px",
      },
    },
  },
  plugins: [],
};

export default config;
