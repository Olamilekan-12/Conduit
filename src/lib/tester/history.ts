import { z } from "zod";

const entry = z.object({
  id: z.string(),
  at: z.number(),
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
  path: z.string().max(1024),
  body: z.string().max(20000).default(""),
  headers: z.array(z.object({ key: z.string(), value: z.string() })).default([]),
  status: z.number().nullable(),
  ms: z.number().nullable(),
});
export type HistoryEntry = z.infer<typeof entry>;
export const MAX_HISTORY = 25;

/** localStorage is user-controlled input like any other: validate it, drop what does not fit, never throw. */
export function parseHistory(raw: string | null): HistoryEntry[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.flatMap((d) => {
      const r = entry.safeParse(d);
      return r.success ? [r.data] : [];
    }).slice(0, MAX_HISTORY);
  } catch {
    return [];
  }
}

/** Newest first. Re-sending the same request moves it to the top instead of filling the list with copies. */
export function pushHistory(list: HistoryEntry[], next: HistoryEntry): HistoryEntry[] {
  const same = (e: HistoryEntry) => e.method === next.method && e.path === next.path && e.body === next.body;
  return [next, ...list.filter((e) => !same(e))].slice(0, MAX_HISTORY);
}

export const historyKey = (workspaceId: string) => `conduit:tester-history:${workspaceId}`;
