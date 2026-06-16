import type { Config } from "tailwindcss";

// Brand tokens carried over from the Mediaserv Minds portal design.
const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        surf: "var(--surf)",
        surf2: "var(--surf2)",
        bord: "var(--bord)",
        bord2: "var(--bord2)",
        txt: "var(--txt)",
        muted: "var(--muted)",
        blue: "var(--blue)",
        purp: "var(--purp)",
        amb: "var(--amb)",
        grn: "var(--grn)",
        red: "var(--red)",
      },
      borderRadius: { brand: "10px" },
      fontFamily: {
        sans: ["'DM Sans'", "system-ui", "sans-serif"],
        mono: ["'DM Mono'", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
