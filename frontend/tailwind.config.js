/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        bg: v("bg"), surface: v("surface"), surface2: v("surface-2"), line: v("line"),
        ink: v("ink"), muted: v("muted"), accent: v("accent"), "accent-ink": v("accent-ink"), kcal: v("kcal"),
      },
      fontFamily: {
        display: ['"Barlow Condensed"', "Impact", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
        sans: ["Manrope", "system-ui", "sans-serif"],
      },
      borderRadius: { xl: "14px", "2xl": "18px" },
      keyframes: {
        "slide-down": { from: { opacity: 0, transform: "translate(-50%, -12px)" }, to: { opacity: 1, transform: "translate(-50%, 0)" } },
        pop: { "0%": { transform: "scale(.96)", opacity: 0 }, "100%": { transform: "scale(1)", opacity: 1 } },
      },
      animation: { "slide-down": "slide-down .35s ease-out", pop: "pop .18s ease-out" },
    },
  },
  plugins: [],
};
