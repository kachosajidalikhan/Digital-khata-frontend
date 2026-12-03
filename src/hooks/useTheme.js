import { useSyncExternalStore } from "react";

const KEY = "khata-theme"; // "light" | "dark" | "system"
const listeners = new Set();
const dark = () => matchMedia("(prefers-color-scheme: dark)").matches;

export const getTheme = () => {
  try { return localStorage.getItem(KEY) || "system"; } catch { return "system"; }
};
export function applyTheme(mode = getTheme()) {
  const on = mode === "dark" || (mode === "system" && dark());
  document.documentElement.classList.toggle("dark", on);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", on ? "#0f172a" : "#059669");
}
export function setTheme(mode) {
  try { localStorage.setItem(KEY, mode); } catch { /* ignore */ }
  applyTheme(mode);
  listeners.forEach((l) => l());
}
// app shuru hote hi ek baar chalao (main.jsx mein)
export function initTheme() {
  applyTheme();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => getTheme() === "system" && applyTheme());
}
export const useTheme = () => [
  useSyncExternalStore((cb) => (listeners.add(cb), () => listeners.delete(cb)), getTheme),
  setTheme,
];