import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TesterView } from "@/components/tester/tester-view";
import { createClient } from "@/lib/supabase/server";
import { SAVED_COLUMNS, type SavedRequest } from "@/lib/supabase/types";
import { parseTryParams } from "@/lib/tester/request";
import { getWorkspaceContext } from "@/lib/workspace";
import { canManage } from "@/lib/workspace-types";

export const metadata: Metadata = { title: "API tester" };

export default async function TesterPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const initial = parseTryParams(await searchParams);
  const ctx = await getWorkspaceContext();
  if (!ctx?.active) redirect("/overview");

  const supabase = await createClient();
  const { data, error } = await supabase.from("saved_requests").select(SAVED_COLUMNS).eq("workspace_id", ctx.active.id).order("created_at", { ascending: false }).order("id");
  if (error) throw new Error(error.message);

  return <TesterView key={ctx.active.id} workspaceId={ctx.active.id} userId={ctx.user.id} canManage={canManage(ctx.active.role)} canSave={ctx.active.role !== "viewer"} initialSaved={data as SavedRequest[]} initial={initial} />;
}
