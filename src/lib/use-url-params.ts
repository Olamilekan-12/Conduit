"use client";

import { useCallback } from "react";
import { useSearchParams } from "next/navigation";

/**
 * Reads params reactively and writes them with history.replaceState, which Next syncs into
 * useSearchParams without a server round-trip. Pass null to remove a param.
 */
export function useUrlParams() {
  const params = useSearchParams();
  const setParams = useCallback((patch: Record<string, string | null>) => {
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    const qs = next.toString();
    window.history.replaceState(null, "", qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
  }, []);
  return { params, setParams };
}

export function oneOf<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}
