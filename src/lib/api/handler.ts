import "server-only";
import { randomBytes } from "node:crypto";
import { after, NextResponse } from "next/server";
import { hashKey } from "@/lib/keys/generate";
import { createAdminClient } from "@/lib/supabase/admin";
import type { HttpMethod } from "@/lib/supabase/types";
import { clientIp, parseBearer, redactHeaders, truncate } from "./http";
import { error, hasScope, parseSimulation, requiredScope, route, simulatedError, type ApiResponse } from "./router";

export const RATE_LIMIT = 30; // requests per key per clock minute (fixed window)
const MAX_BODY = 100_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * One request through the demo API: authenticate, rate-limit, authorise, (optionally simulate a
 * failure), route, respond, and log. Once a key is recognised every outcome is logged, including
 * 401s for revoked keys and 429s, because those are exactly the requests someone will look for.
 */
export async function handleApi(request: Request, segments: string[]): Promise<Response> {
  const started = performance.now();
  const requestId = `req_${randomBytes(6).toString("hex")}`;
  const url = new URL(request.url);
  const method = request.method as HttpMethod;
  const base = { "x-request-id": requestId };
  const send = (r: ApiResponse, extra: Record<string, string> = {}) => NextResponse.json(r.body, { status: r.status, headers: { ...base, ...extra } });

  const bodyText = await request.text();
  if (bodyText.length > MAX_BODY) return send(error(413, "payload_too_large", `Request bodies are limited to ${MAX_BODY / 1000} KB.`));

  const secret = parseBearer(request.headers.get("authorization"));
  if (!secret) return send(error(401, "missing_api_key", "Send your key as: Authorization: Bearer sk_..."), { "www-authenticate": "Bearer" });

  const admin = createAdminClient();
  const { data: key } = await admin
    .from("api_keys")
    .select("id, workspace_id, environment, scopes, revoked_at, expires_at, last_used_at")
    .eq("key_hash", hashKey(secret))
    .maybeSingle();
  // One message for "never existed" so the response teaches an attacker nothing about which keys do.
  if (!key) return send(error(401, "invalid_api_key", "That API key is not valid."), { "www-authenticate": "Bearer" });

  const resource = segments[0] ?? "";
  let result: ApiResponse;
  let headers: Record<string, string> = {};

  if (key.revoked_at) result = error(401, "api_key_revoked", "This API key has been revoked.");
  else if (key.expires_at && new Date(key.expires_at).getTime() <= Date.now()) result = error(401, "api_key_expired", "This API key has expired.");
  else {
    // One atomic increment: concurrent requests cannot both read the same stale count.
    const { data: hit, error: limitError } = await admin.rpc("hit_rate_limit", { p_key: key.id });
    // Fail CLOSED. A limiter that quietly stops limiting when its database call breaks is worse than
    // no limiter, because nobody finds out. A loud 503 gets noticed on the first request.
    if (limitError || !hit?.[0]) {
      console.error("rate limiter unavailable", limitError?.message);
      return send(error(503, "service_unavailable", "Rate limiting is temporarily unavailable. Try again shortly."));
    }
    const hits = hit[0].hit_count;
    const secondsToReset = 60 - new Date().getUTCSeconds();
    headers = { "x-ratelimit-limit": String(RATE_LIMIT), "x-ratelimit-remaining": String(Math.max(RATE_LIMIT - hits, 0)), "x-ratelimit-reset": String(secondsToReset) };

    if (hits > RATE_LIMIT) {
      result = error(429, "rate_limited", `Limit is ${RATE_LIMIT} requests per minute per key. Try again in ${secondsToReset}s.`);
      headers = { ...headers, "retry-after": String(secondsToReset) };
    } else if (resource !== "ping" && !hasScope(key.scopes, requiredScope(method, resource)) && isKnownResource(resource)) {
      const needed = requiredScope(method, resource);
      result = error(403, "insufficient_scope", `This key lacks the "${needed}" scope.`, { required_scope: needed });
    } else {
      const sim = parseSimulation(url.searchParams);
      if (sim.delayMs) await sleep(sim.delayMs);
      result = sim.status ? simulatedError(sim.status) : route({ method, segments, query: url.searchParams, body: bodyText }, { keyId: key.id, workspaceId: key.workspace_id, environment: key.environment });
    }
  }

  const latency = Math.round(performance.now() - started);
  const responseBody = JSON.stringify(result.body);

  // After the response has gone out, so logging never adds to the caller's latency.
  after(async () => {
    const db = createAdminClient();
    const { error: logError } = await db.from("request_logs").insert({
      workspace_id: key.workspace_id,
      api_key_id: key.id,
      method,
      path: truncate(`/v1/${segments.join("/")}${url.search}`, 500),
      status: result.status,
      latency_ms: latency,
      ip: clientIp(request.headers),
      user_agent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
      request_headers: redactHeaders(request.headers),
      request_body: bodyText ? truncate(bodyText) : null,
      response_body: truncate(responseBody),
    });
    if (logError) console.error("request log failed", logError.message);
    // Throttled to one write a minute per key: last_used_at is a hint, not an audit trail.
    if (!key.last_used_at || Date.now() - new Date(key.last_used_at).getTime() > 60_000) {
      await db.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", key.id);
    }
  });

  return send(result, headers);
}

const KNOWN = new Set(["balance", "charges", "customers", "invoices", "events", "payouts"]);
const isKnownResource = (r: string) => KNOWN.has(r);
