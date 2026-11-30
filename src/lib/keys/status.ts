import type { ApiKey } from "@/lib/supabase/types";

export type KeyStatus = "active" | "expiring" | "expired" | "revoked";
const SOON_MS = 7 * 864e5;

export function keyStatus(key: Pick<ApiKey, "revoked_at" | "expires_at">, now = Date.now()): KeyStatus {
  if (key.revoked_at) return "revoked";
  if (key.expires_at) {
    const left = new Date(key.expires_at).getTime() - now;
    if (left <= 0) return "expired";
    if (left <= SOON_MS) return "expiring";
  }
  return "active";
}

export type KeyFilters = { q: string; env: "all" | "live" | "test"; status: "active" | "revoked" | "all" };

/** "active" includes expiring; "revoked" includes expired, since neither can authenticate anymore. */
export function filterKeys(keys: ApiKey[], f: KeyFilters, now = Date.now()) {
  const q = f.q.trim().toLowerCase();
  return keys.filter((k) => {
    if (f.env !== "all" && k.environment !== f.env) return false;
    const s = keyStatus(k, now);
    const usable = s === "active" || s === "expiring";
    if (f.status === "active" && !usable) return false;
    if (f.status === "revoked" && usable) return false;
    if (q && !k.name.toLowerCase().includes(q) && !k.prefix.toLowerCase().includes(q)) return false;
    return true;
  });
}
