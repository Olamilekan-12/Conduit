import { z } from "zod";
import type { HttpMethod, LogRow } from "@/lib/supabase/types";

export const STATUS_OPTIONS = ["all", "2xx", "3xx", "4xx", "5xx"] as const;
export const METHOD_OPTIONS = ["all", "GET", "POST", "PUT", "PATCH", "DELETE"] as const;
export const RANGES = [
  { value: "1h", ms: 36e5, label: "1 hour" },
  { value: "24h", ms: 864e5, label: "24 hours" },
  { value: "7d", ms: 7 * 864e5, label: "7 days" },
  { value: "30d", ms: 30 * 864e5, label: "30 days" },
] as const;

export type StatusClass = (typeof STATUS_OPTIONS)[number];
export type RangeId = (typeof RANGES)[number]["value"];
export type LogFilters = {
  q: string;
  status: StatusClass;
  method: "all" | HttpMethod;
  key: string; // "all" or an api key uuid
  range: RangeId;
};

export const DEFAULT_FILTERS: LogFilters = { q: "", status: "all", method: "all", key: "all", range: "7d" };

type Source = URLSearchParams | Record<string, string | string[] | undefined>;
const get = (src: Source, k: string) => {
  const v = src instanceof URLSearchParams ? src.get(k) : src[k];
  return (Array.isArray(v) ? v[0] : v) ?? undefined;
};
const oneOf = <T extends string>(v: string | undefined, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);

/** Untrusted URL in, safe filters out. Anything unrecognised silently falls back to the default. */
export function parseFilters(src: Source): LogFilters {
  const key = get(src, "key");
  return {
    q: (get(src, "q") ?? "").slice(0, 120),
    status: oneOf(get(src, "status"), STATUS_OPTIONS, "all"),
    method: oneOf(get(src, "method"), METHOD_OPTIONS, "all"),
    key: key && z.uuid().safeParse(key).success ? key : "all",
    range: oneOf(get(src, "range"), RANGES.map((r) => r.value), DEFAULT_FILTERS.range),
  };
}

/** Params to write to the URL: defaults become null so a clean view has a clean URL. */
export function toParams(f: LogFilters): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const k of Object.keys(DEFAULT_FILTERS) as (keyof LogFilters)[]) out[k] = f[k] === DEFAULT_FILTERS[k] || f[k] === "" ? null : f[k];
  return out;
}

export const isFiltered = (f: LogFilters) => (Object.keys(DEFAULT_FILTERS) as (keyof LogFilters)[]).some((k) => f[k] !== DEFAULT_FILTERS[k]);

/** [min, max) for a status class, or null for "all". */
export function statusBounds(s: StatusClass): [number, number] | null {
  if (s === "all") return null;
  const hundred = Number(s[0]) * 100;
  return [hundred, hundred + 100];
}

export const rangeSince = (range: RangeId, now = Date.now()) => new Date(now - RANGES.find((r) => r.value === range)!.ms).toISOString();

/** LIKE treats % and _ as wildcards. A user searching "100%" means the literal percent sign. */
export const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** The same predicate the database applies, for rows that arrive over Realtime and never saw a query. */
export function matchesFilters(row: Pick<LogRow, "method" | "path" | "status" | "api_key_id" | "created_at">, f: LogFilters, since: string): boolean {
  if (row.created_at < since) return false;
  const b = statusBounds(f.status);
  if (b && (row.status < b[0] || row.status >= b[1])) return false;
  if (f.method !== "all" && row.method !== f.method) return false;
  if (f.key !== "all" && row.api_key_id !== f.key) return false;
  if (f.q.trim() && !row.path.toLowerCase().includes(f.q.trim().toLowerCase())) return false;
  return true;
}
