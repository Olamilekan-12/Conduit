"use client";

import { useSyncExternalStore } from "react";
import { historyKey, parseHistory, pushHistory, type HistoryEntry } from "@/lib/tester/history";

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb); // another tab changed it
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage blocked (private mode, policy): history just does not persist
  }
};

/** Per-workspace request history in localStorage, as an external store so server and client render agree. */
export function useHistory(workspaceId: string) {
  const key = historyKey(workspaceId);
  const raw = useSyncExternalStore(subscribe, () => read(key), () => null);
  const write = (next: HistoryEntry[]) => {
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
    listeners.forEach((l) => l());
  };
  return {
    entries: parseHistory(raw),
    push: (e: HistoryEntry) => write(pushHistory(parseHistory(read(key)), e)),
    clear: () => write([]),
  };
}
