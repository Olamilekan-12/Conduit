import "server-only";
import { createClient } from "@/lib/supabase/server";
import { windows, type DayRow, type Range } from "./usage";

export type KeyUsage = { key_id: string | null; name: string; prefix: string; requests: number; errors: number };

/** Two periods of daily rollups plus the per-key split, all under the caller's RLS. */
export async function getUsage(workspaceId: string, range: Range) {
  const w = windows(range);
  const supabase = await createClient();

  const [daily, byKey] = await Promise.all([
    supabase
      .from("usage_daily")
      .select("day, requests, errors, p50_ms, p95_ms")
      .eq("workspace_id", workspaceId)
      .gte("day", w.previous.from)
      .lte("day", w.current.to)
      .order("day"),
    supabase.rpc("usage_by_key", { p_workspace: workspaceId, p_since: `${w.current.from}T00:00:00Z` }),
  ]);
  if (daily.error) throw new Error(daily.error.message);
  if (byKey.error) throw new Error(byKey.error.message);

  return { windows: w, rows: daily.data as DayRow[], keys: byKey.data as KeyUsage[] };
}
