import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LogsView } from "@/components/logs/logs-view";
import { parseFilters, rangeSince } from "@/lib/logs/filters";
import { fetchLogs } from "@/lib/logs/query";
import { createClient } from "@/lib/supabase/server";
import { API_KEY_COLUMNS, type ApiKey } from "@/lib/supabase/types";
import { getWorkspaceContext } from "@/lib/workspace";
import { canManage } from "@/lib/workspace-types";

export const metadata: Metadata = { title: "Request logs" };

export default async function LogsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const filters = parseFilters(sp);
  const ctx = await getWorkspaceContext();
  if (!ctx?.active) redirect("/overview");

  const supabase = await createClient();
  const since = rangeSince(filters.range);
  const [first, keys] = await Promise.all([
    fetchLogs(supabase, ctx.active.id, filters, since),
    supabase.from("api_keys").select(API_KEY_COLUMNS).eq("workspace_id", ctx.active.id).order("created_at", { ascending: false }).order("id"),
  ]);
  if (keys.error) throw new Error(keys.error.message);

  // key= remounts the view whenever the slice changes, so live buffers never leak across filters.
  return <LogsView key={`${ctx.active.id}|${JSON.stringify(filters)}`} workspaceId={ctx.active.id} filters={filters} since={since} canManage={canManage(ctx.active.role)} keys={keys.data as ApiKey[]} first={first} />;
}
