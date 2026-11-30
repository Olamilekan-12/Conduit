import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KeysView } from "@/components/keys/keys-view";
import { createClient } from "@/lib/supabase/server";
import { API_KEY_COLUMNS, type ApiKey } from "@/lib/supabase/types";
import { getWorkspaceContext } from "@/lib/workspace";
import { canManage } from "@/lib/workspace-types";

export const metadata: Metadata = { title: "API keys" };

export default async function KeysPage() {
  const ctx = await getWorkspaceContext();
  if (!ctx?.active) redirect("/overview");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("api_keys")
    .select(API_KEY_COLUMNS)
    .eq("workspace_id", ctx.active.id)
    .order("created_at", { ascending: false })
    .order("id");
  if (error) throw new Error(error.message);

  // key= remounts the view per workspace so the query cache never shows another workspace's rows.
  return <KeysView key={ctx.active.id} workspaceId={ctx.active.id} canManage={canManage(ctx.active.role)} initialKeys={data as ApiKey[]} />;
}
