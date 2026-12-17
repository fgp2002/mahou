import type { Config } from "tailwindcss";

// Todo sale de variables CSS (globals.css): colores, radios, tipografía y movimiento se definen una sola vez.
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
const scale = (prefix: string, steps: number[]) => Object.fromEntries(steps.map((s) => [s, v(`${prefix}-${s}`)]));

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    colors: {
      transparent: "transparent",
      current: "currentColor",
      white: v("white"),
      black: "#000",
      "on-accent": v("on-accent"),
      bodega: { DEFAULT: v("bodega"), ink: v("bodega-ink"), soft: v("bodega-soft") },
      gold: v("gold"),
      chart: v("chart"),
      "on-photo": v("on-photo"),
      slate: scale("slate", [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]),
      brand: scale("brand", [50, 100, 300, 500, 600, 700, 800]),
      red: scale("red", [100, 600, 700]),
      green: scale("green", [100, 600, 700]),
      amber: scale("amber", [50, 100, 300, 600, 700, 800]),
      orange: scale("orange", [100, 800]),
      st: { ok: v("st-ok"), pend: v("st-pend"), soon: v("st-soon"), late: v("st-late"), none: v("st-none") },
    },
    // Escala tipográfica única (tamaño / interlineado). No se usan tamaños sueltos.
    fontSize: {
      "2xs": ["var(--fs-2xs)", { lineHeight: "1rem" }],
      xs: ["var(--fs-xs)", { lineHeight: "1rem" }],
      sm: ["var(--fs-sm)", { lineHeight: "1.25rem" }],
      base: ["var(--fs-base)", { lineHeight: "1.5rem" }],
      lg: ["var(--fs-lg)", { lineHeight: "1.5rem" }],
      xl: ["var(--fs-xl)", { lineHeight: "1.75rem" }],
      "2xl": ["var(--fs-2xl)", { lineHeight: "2rem" }],
      "3xl": ["var(--fs-3xl)", { lineHeight: "2.25rem" }],
      "4xl": ["var(--fs-4xl)", { lineHeight: "1.05" }],
      "5xl": ["var(--fs-5xl)", { lineHeight: "1" }],
    },
    borderRadius: {
      none: "0",
      sm: "var(--r-xs)",
      DEFAULT: "var(--r-xs)",
      md: "var(--r-sm)",
      lg: "var(--r-md)",
      xl: "var(--r-md)",
      "2xl": "var(--r-lg)",
      "3xl": "var(--r-xl)",
      full: "9999px",
    },
    transitionTimingFunction: { DEFAULT: "var(--ease)", out: "var(--ease)", "in-out": "var(--ease)" },
    transitionDuration: { DEFAULT: "var(--dur-2)", 75: "var(--dur-1)", 100: "var(--dur-1)", 150: "var(--dur-1)", 200: "var(--dur-2)", 300: "var(--dur-3)", 500: "var(--dur-3)" },
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgb(var(--shadow-rgb) / 0.05), 0 1px 3px rgb(var(--shadow-rgb) / 0.04)",
        pop: "0 2px 6px rgb(var(--shadow-rgb) / 0.06), 0 12px 32px rgb(var(--shadow-rgb) / 0.14)",
        brand: "0 6px 16px -6px rgb(var(--brand-600) / 0.5)",
      },
    },
  },
  plugins: [],
};
export default config;
