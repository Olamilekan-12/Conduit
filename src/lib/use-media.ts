"use client";

import { useSyncExternalStore } from "react";

/** matchMedia as an external store: hydration-safe, and no effect-driven state. */
export function useMedia(query: string, serverDefault = true) {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => serverDefault,
  );
}
