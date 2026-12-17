// Player settings: theme, motion, currency display, sound and expert mode.
// Saved in localStorage; the game works the same if storage is blocked.
//
// theme:    "system" | "light" | "dark"   (stored as bcf:theme for index.html)
// motion:   "system" | "reduce"           (reduce sets <html data-motion="reduce">)
// currency: "both" | "local" | "usd"      (how foreign prices are shown)
// sound:    on by default
// expert:   off by default; hides the "% back" under each card in the hand
import { createContext, useContext, useEffect, useState } from "react";
import { local } from "./api/storage.js";

const DEFAULTS = { motion: "system", currency: "both", sound: true, expert: false };
// Settings saved before v2 stored sound: false without the player choosing
// it (it was the old default), so that value is dropped once.
const SETTINGS_VERSION = 2;

function readSaved() {
  const saved = local.get("bcf:settings") ?? {};
  if (saved.v !== SETTINGS_VERSION) delete saved.sound;
  return saved;
}
const SettingsContext = createContext({ ...DEFAULTS, theme: "system", update: () => {} });

function readTheme() {
  try {
    const t = localStorage.getItem("bcf:theme");
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

function applyTheme(theme) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.content = theme === "system" ? "light dark" : theme;
  try {
    if (theme === "system") localStorage.removeItem("bcf:theme");
    else localStorage.setItem("bcf:theme", theme);
  } catch {
    // not saved, but still applied for this visit
  }
}

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => ({ ...DEFAULTS, ...readSaved(), theme: readTheme() }));

  useEffect(() => {
    const { theme, ...rest } = settings;
    applyTheme(theme);
    local.set("bcf:settings", { ...rest, v: SETTINGS_VERSION });
    if (settings.motion === "reduce") document.documentElement.dataset.motion = "reduce";
    else delete document.documentElement.dataset.motion;
  }, [settings]);

  // Keep other tabs in step when the theme changes there.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "bcf:theme") setSettings((s) => ({ ...s, theme: readTheme() }));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const update = (patch) => setSettings((s) => ({ ...s, ...patch }));
  return <SettingsContext.Provider value={{ ...settings, update }}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  return useContext(SettingsContext);
}

// True when animations should run: neither the system nor the player asked
// for reduced motion.
export function motionAllowed() {
  return (
    document.documentElement.dataset.motion !== "reduce" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
