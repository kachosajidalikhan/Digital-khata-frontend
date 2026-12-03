/** @type {import('tailwindcss').Config} */
const slate = Object.fromEntries(
  [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((n) => [n, `rgb(var(--slate-${n}) / <alpha-value>)`]),
);

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: { slate, surface: "rgb(var(--surface) / <alpha-value>)" },
    },
  },
  plugins: [],
};