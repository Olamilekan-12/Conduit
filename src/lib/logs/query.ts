import type { SupabaseClient } from "@supabase/supabase-js";
import { LOG_LIST_COLUMNS, type Database, type LogRow } from "@/lib/supabase/types";
import { escapeLike, statusBounds, type LogFilters } from "./filters";

export const PAGE_SIZE = 50;
/** Keyset cursor. `created_at` stays the raw string from Postgres: round-tripping through Date would drop microseconds. */
export type LogCursor = { created_at: string; id: number };
export type LogPage = { rows: LogRow[]; next: LogCursor | null };

/**
 * One page of logs, newest first. Keyset pagination (not OFFSET): cost stays flat on page 50 and a
 * burst of new requests cannot shift rows between pages. Runs on the server for the first page and in
 * the browser for the rest, always under the caller's RLS.
 */
export async function fetchLogs(client: SupabaseClient<Database>, workspaceId: string, f: LogFilters, since: string, cursor?: LogCursor | null): Promise<LogPage> {
  let q = client
    .from("request_logs")
    .select(LOG_LIST_COLUMNS)
    .eq("workspace_id", workspaceId)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1); // one extra row tells us whether another page exists, no COUNT needed

  const bounds = statusBounds(f.status);
  if (bounds) q = q.gte("status", bounds[0]).lt("status", bounds[1]);
  if (f.method !== "all") q = q.eq("method", f.method);
  if (f.key !== "all") q = q.eq("api_key_id", f.key);
  if (f.q.trim()) q = q.ilike("path", `%${escapeLike(f.q.trim())}%`);
  if (cursor) q = q.or(`created_at.lt."${cursor.created_at}",and(created_at.eq."${cursor.created_at}",id.lt.${cursor.id})`);

  const { data, error } = await q;
  if (error) throw new Error(error.message);

  const all = data as LogRow[];
  const rows = all.slice(0, PAGE_SIZE);
  const last = rows[rows.length - 1];
  return { rows, next: all.length > PAGE_SIZE && last ? { created_at: last.created_at, id: last.id } : null };
}
