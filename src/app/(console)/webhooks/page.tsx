import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WebhooksView } from "@/components/webhooks/webhooks-view";
import { createClient } from "@/lib/supabase/server";
import { WEBHOOK_COLUMNS, type WebhookEndpoint } from "@/lib/supabase/types";
import { getWorkspaceContext } from "@/lib/workspace";
import { canManage } from "@/lib/workspace-types";

export const metadata: Metadata = { title: "Webhooks" };

export default async function WebhooksPage() {
  const ctx = await getWorkspaceContext();
  if (!ctx?.active) redirect("/overview");

  const supabase = await createClient();
  const [endpoints, recent] = await Promise.all([
    supabase.from("webhook_endpoints").select(WEBHOOK_COLUMNS).eq("workspace_id", ctx.active.id).order("created_at", { ascending: false }).order("id"),
    // Light columns only: enough to grade each endpoint's health without shipping payloads to the list.
    supabase.from("webhook_deliveries").select("endpoint_id, status_code").eq("workspace_id", ctx.active.id).order("created_at", { ascending: false }).order("id").limit(300),
  ]);
  if (endpoints.error) throw new Error(endpoints.error.message);
  if (recent.error) throw new Error(recent.error.message);

  return <WebhooksView key={ctx.active.id} workspaceId={ctx.active.id} canManage={canManage(ctx.active.role)} initialEndpoints={endpoints.data as WebhookEndpoint[]} recent={recent.data} />;
}
