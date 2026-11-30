"use client";

import { useSyncExternalStore } from "react";
import { MoonIcon, SunIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";

type Theme = "dark" | "light";
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}
const getTheme = (): Theme =>
  document.documentElement.dataset.theme === "light" ? "light" : "dark";

export function toggleTheme() {
  const next: Theme = getTheme() === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("theme", next);
  listeners.forEach((l) => l());
}

export function ThemeToggle() {
  // External store keeps this hydration-safe: the server snapshot is always "dark".
  const theme = useSyncExternalStore(subscribe, getTheme, () => "dark" as Theme);

  return (
    <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
      {theme === "dark" ? <SunIcon /> : <MoonIcon />}
    </Button>
  );
}

/** Runs before paint so a saved light theme never flashes dark. */
export const themeInitScript = `try{var t=localStorage.getItem("theme");if(t==="light")document.documentElement.dataset.theme="light"}catch(e){}`;
