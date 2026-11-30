"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { TEST_EVENT } from "@/config/events";
import { fail, type Result } from "@/lib/result";
import { createAdminClient } from "@/lib/supabase/admin";
import { WEBHOOK_COLUMNS, type WebhookDelivery, type WebhookEndpoint } from "@/lib/supabase/types";
import { deliver } from "@/lib/webhooks/deliver";
import { endpointSchema } from "@/lib/webhooks/schema";
import { requireManager } from "@/lib/workspace-guard";
import { createClient } from "@/lib/supabase/server";

const id = z.uuid();
const hex = (n = 6) => randomBytes(n).toString("hex");
const newSecret = () => `whsec_${randomBytes(24).toString("base64url")}`;

/** A real failure is data to record, but a runaway client should not turn one endpoint into a request cannon. */
async function tooManyRecent(endpointId: string) {
  const supabase = await createClient();
  const { count } = await supabase.from("webhook_deliveries").select("id", { count: "exact", head: true }).eq("endpoint_id", endpointId).gte("created_at", new Date(Date.now() - 60_000).toISOString());
  return (count ?? 0) >= 20;
}

async function loadEndpoint(endpointId: string): Promise<Result<WebhookEndpoint>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("webhook_endpoints").select(WEBHOOK_COLUMNS).eq("id", endpointId).maybeSingle();
  if (error) return fail(error);
  if (!data) return { ok: false, error: "That endpoint no longer exists." };
  return { ok: true, data: data as WebhookEndpoint };
}

export async function createEndpointAction(workspaceId: string, input: unknown): Promise<Result<{ endpoint: WebhookEndpoint; secret: string }>> {
  const ws = id.safeParse(workspaceId);
  const parsed = endpointSchema.safeParse(input);
  if (!ws.success) return { ok: false, error: "Unknown workspace." };
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const guard = await requireManager(ws.data);
  if (!guard.ok) return guard;

  // Generated here, returned once. Only the last four characters are ever readable again.
  const secret = newSecret();
  const { data, error } = await guard.supabase
    .from("webhook_endpoints")
    .insert({ workspace_id: ws.data, url: parsed.data.url, description: parsed.data.description || null, events: parsed.data.events, secret, secret_last4: secret.slice(-4) })
    .select(WEBHOOK_COLUMNS)
    .single();
  if (error) return fail(error);

  revalidatePath("/webhooks");
  return { ok: true, data: { endpoint: data as WebhookEndpoint, secret } };
}

export async function updateEndpointAction(endpointId: string, patch: unknown): Promise<Result<WebhookEndpoint>> {
  if (!id.safeParse(endpointId).success) return { ok: false, error: "Unknown endpoint." };
  const parsed = endpointSchema.partial().extend({ enabled: z.boolean().optional() }).safeParse(patch);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const update = { ...parsed.data, ...(parsed.data.description !== undefined ? { description: parsed.data.description || null } : {}) };
  const { data, error } = await supabase.from("webhook_endpoints").update(update).eq("id", endpointId).select(WEBHOOK_COLUMNS);
  if (error) return fail(error);
  if (!data?.length) return { ok: false, error: "That endpoint no longer exists, or you cannot edit it." };

  revalidatePath("/webhooks");
  return { ok: true, data: data[0] as WebhookEndpoint };
}

export async function deleteEndpointAction(endpointId: string): Promise<Result<null>> {
  if (!id.safeParse(endpointId).success) return { ok: false, error: "Unknown endpoint." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("webhook_endpoints").delete().eq("id", endpointId).select("id");
  if (error) return fail(error);
  if (!data?.length) return { ok: false, error: "That endpoint no longer exists, or you cannot delete it." };
  revalidatePath("/webhooks");
  return { ok: true, data: null };
}

export async function rotateSecretAction(endpointId: string): Promise<Result<{ secret: string; last4: string }>> {
  if (!id.safeParse(endpointId).success) return { ok: false, error: "Unknown endpoint." };
  const found = await loadEndpoint(endpointId);
  if (!found.ok) return found;
  const guard = await requireManager(found.data.workspace_id);
  if (!guard.ok) return guard;

  const secret = newSecret();
  const { error } = await createAdminClient().from("webhook_endpoints").update({ secret, secret_last4: secret.slice(-4) }).eq("id", endpointId);
  if (error) return fail(error);
  revalidatePath("/webhooks");
  return { ok: true, data: { secret, last4: secret.slice(-4) } };
}

/** Sign, send and record one delivery. The secret never leaves the server: it is read with the admin key, after the role check. */
async function sendAndRecord(endpoint: WebhookEndpoint, event: string, payload: unknown, attempt: number): Promise<Result<WebhookDelivery>> {
  const admin = createAdminClient();
  const { data: secretRow, error: secretError } = await admin.from("webhook_endpoints").select("secret").eq("id", endpoint.id).single();
  if (secretError) return fail(secretError);

  const deliveryId = `dlv_${hex()}`;
  const result = await deliver({ url: endpoint.url, secret: secretRow.secret, deliveryId, event, body: JSON.stringify(payload) });

  const { data, error } = await admin
    .from("webhook_deliveries")
    .insert({ endpoint_id: endpoint.id, workspace_id: endpoint.workspace_id, event_type: event, payload: payload as never, attempt, ...result })
    .select("*")
    .single();
  if (error) return fail(error);
  revalidatePath("/webhooks");
  return { ok: true, data: data as WebhookDelivery };
}

export async function sendTestEventAction(endpointId: string): Promise<Result<WebhookDelivery>> {
  if (!id.safeParse(endpointId).success) return { ok: false, error: "Unknown endpoint." };
  const found = await loadEndpoint(endpointId);
  if (!found.ok) return found;
  const guard = await requireManager(found.data.workspace_id);
  if (!guard.ok) return guard;
  if (await tooManyRecent(endpointId)) return { ok: false, error: "Too many deliveries in the last minute. Wait a moment and try again." };

  const payload = { id: `evt_${hex()}`, type: TEST_EVENT, created: new Date().toISOString(), data: { message: "This is a test event from Conduit." } };
  return sendAndRecord(found.data, TEST_EVENT, payload, 1);
}

/** Replays the original payload byte for byte, as a new delivery with the attempt number bumped. */
export async function replayDeliveryAction(deliveryId: string): Promise<Result<WebhookDelivery>> {
  if (!id.safeParse(deliveryId).success) return { ok: false, error: "Unknown delivery." };
  const supabase = await createClient();
  const { data: original, error } = await supabase.from("webhook_deliveries").select("*").eq("id", deliveryId).maybeSingle();
  if (error) return fail(error);
  if (!original) return { ok: false, error: "That delivery no longer exists." };

  const found = await loadEndpoint(original.endpoint_id);
  if (!found.ok) return found;
  const guard = await requireManager(found.data.workspace_id);
  if (!guard.ok) return guard;
  if (await tooManyRecent(found.data.id)) return { ok: false, error: "Too many deliveries in the last minute. Wait a moment and try again." };

  return sendAndRecord(found.data, original.event_type, original.payload, original.attempt + 1);
}
