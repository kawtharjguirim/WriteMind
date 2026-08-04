/** @type {import('tailwindcss').Config} */
const config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "rgb(var(--color-paper) / <alpha-value>)",
        "paper-sunken": "rgb(var(--color-paper-sunken) / <alpha-value>)",
        ink: "rgb(var(--color-ink) / <alpha-value>)",
        "ink-soft": "rgb(var(--color-ink-soft) / <alpha-value>)",
        "ink-faint": "rgb(var(--color-ink-faint) / <alpha-value>)",
        line: "rgb(var(--color-line) / <alpha-value>)",
        "line-strong": "rgb(var(--color-line-strong) / <alpha-value>)",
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
        "toggle-off": "#8A9A93",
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

module.exports = config;
