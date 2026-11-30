"use server";

import { randomBytes } from "node:crypto";
import { z } from "zod";
import { fail, type Result } from "@/lib/result";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient, getUser } from "@/lib/supabase/server";
import type { HttpMethod } from "@/lib/supabase/types";
import { canManage } from "@/lib/workspace-types";

const ROUTES: readonly [HttpMethod, string][] = [
  ["POST", "/v1/charges"],
  ["GET", "/v1/customers/cus_{id}"],
  ["GET", "/v1/invoices?limit=25"],
  ["POST", "/v1/payouts"],
  ["GET", "/v1/balance"],
  ["PUT", "/v1/keys/key_{id}/rotate"],
  ["GET", "/v1/events/evt_{id}"],
];
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
const hex = () => randomBytes(3).toString("hex");

/**
 * Demo helper: writes a few realistic requests so the live tail has something to show. Logs are
 * machine-written (no client INSERT policy exists), so this uses the secret key, but only after
 * proving through the caller's own RLS-bound client that they manage this workspace.
 */
export async function simulateTrafficAction(workspaceId: string, count = 6): Promise<Result<{ inserted: number }>> {
  const ws = z.uuid().safeParse(workspaceId);
  if (!ws.success) return { ok: false, error: "Unknown workspace." };
  const n = Math.min(Math.max(Math.floor(count), 1), 10);

  const user = await getUser();
  if (!user) return { ok: false, error: "Sign in again to continue." };
  const supabase = await createClient();

  const { data: member, error } = await supabase.from("workspace_members").select("role").eq("workspace_id", ws.data).eq("user_id", user.id).maybeSingle();
  if (error) return fail(error);
  if (!member || !canManage(member.role)) return fail({ code: "42501" });

  const { data: keys } = await supabase.from("api_keys").select("id").eq("workspace_id", ws.data).is("revoked_at", null);
  const keyIds = keys?.map((k) => k.id) ?? [];

  const rows = Array.from({ length: n }, () => {
    const [method, path] = pick(ROUTES);
    const r = Math.random();
    const status = r < 0.72 ? pick([200, 200, 201, 204]) : r < 0.84 ? 404 : r < 0.9 ? 429 : r < 0.95 ? 422 : pick([500, 502, 503]);
    return {
      workspace_id: ws.data,
      api_key_id: keyIds.length ? pick(keyIds) : null,
      method,
      path: path.replace("{id}", hex()),
      status,
      latency_ms: status >= 500 ? 800 + Math.floor(Math.random() * 3000) : 20 + Math.floor(Math.random() * 300),
      ip: `203.0.113.${1 + Math.floor(Math.random() * 253)}`,
      user_agent: "conduit-simulator/1.0",
      request_headers: { "content-type": "application/json", "x-request-id": `req_${hex()}${hex()}` },
      request_body: method === "POST" || method === "PUT" ? JSON.stringify({ amount: 500 + Math.floor(Math.random() * 90000), currency: "usd" }) : null,
      response_body: status >= 400 ? JSON.stringify({ error: { code: status === 429 ? "rate_limited" : "invalid_request", message: "See docs for details." } }) : JSON.stringify({ ok: true }),
    };
  });

  const { error: insertError } = await createAdminClient().from("request_logs").insert(rows);
  if (insertError) return fail(insertError);
  return { ok: true, data: { inserted: n } };
}
