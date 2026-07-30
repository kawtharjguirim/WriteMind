import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#FFFFFF",
        "paper-sunken": "#F0FAF6",
        ink: "#0E1512",
        "ink-soft": "#3E4A45",
        "ink-faint": "#7C8D86",
        line: "#DCEFE7",
        "line-strong": "#C3E4D6",
        diamond: {
          DEFAULT: "#00D9A3",
          deep: "#00A87D",
          tint: "#DDFBF0",
        },
        teal: {
          DEFAULT: "#00B88A",
          deep: "#00785D",
          tint: "#D6F7EA",
        },
        flag: {
          DEFAULT: "#FF4438",
          tint: "#FFE2DF",
        },
      },
      fontFamily: {
        display: ["var(--font-display)"],
        body: ["var(--font-body)"],
        mono: ["var(--font-mono)"],
      },
      borderRadius: {
        s: "6px",
        m: "10px",
        l: "16px",
        xl: "22px",
      },
    },
  },
  plugins: [],
};

export default config;
