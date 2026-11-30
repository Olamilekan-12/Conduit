/**
 * End-to-end check of the demo API against a RUNNING server (default http://localhost:3000).
 * Creates throwaway keys with known secrets, exercises every outcome, then verifies what was logged.
 * Usage: pnpm dev (in another terminal), then pnpm api:check
 */
import { createClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "node:crypto";
import type { Database } from "../src/lib/supabase/types";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const admin = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });

let failed = 0;
const expect = (label: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${ok ? "" : `  ${detail}`}`);
  if (!ok) failed++;
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const call = (secret: string | null, method: string, path: string, body?: unknown) =>
  fetch(`${BASE}/api/v1${path}`, { method, headers: { ...(secret ? { authorization: `Bearer ${secret}` } : {}), "content-type": "application/json" }, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });

async function main() {
  const { data: ws } = await admin.from("workspaces").select("id").eq("slug", "acme").single();
  const wid = ws!.id;
  const made: string[] = [];

  async function mkKey(label: string, scopes: string[], extra: { revoked?: boolean; expired?: boolean; env?: "live" | "test" } = {}) {
    const env = extra.env ?? "test";
    const secret = `sk_${env}_apicheck${randomBytes(18).toString("base64url")}`;
    const { data, error } = await admin.from("api_keys").insert({ workspace_id: wid, name: `apicheck ${label}`, environment: env, prefix: secret.slice(0, 12), key_hash: createHash("sha256").update(secret).digest("hex"), scopes }).select("id").single();
    if (error) throw error;
    if (extra.revoked) await admin.from("api_keys").update({ revoked_at: new Date().toISOString() }).eq("id", data.id);
    if (extra.expired) await admin.from("api_keys").update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq("id", data.id);
    made.push(data.id);
    return { secret, id: data.id };
  }
  const logsFor = async (keyId: string) => (await admin.from("request_logs").select("*").eq("api_key_id", keyId).order("id")).data ?? [];

  try {
    const reader = await mkKey("reader", ["charges:read", "balance:read"]);
    const writer = await mkKey("writer", ["charges:write"]);
    const revoked = await mkKey("revoked", ["charges:read"], { revoked: true });
    const expired = await mkKey("expired", ["charges:read"], { expired: true });
    const limited = await mkKey("limited", ["balance:read"]);
    const live = await mkKey("live", ["balance:read"], { env: "live" });

    // ── authentication
    const none = await call(null, "GET", "/balance");
    expect("no Authorization header is 401 missing_api_key", none.status === 401 && (await none.json()).error.code === "missing_api_key");
    expect("401 carries a WWW-Authenticate challenge", none.headers.get("www-authenticate") === "Bearer");
    const bogus = await call("sk_test_thisisnotarealkeyatall1234", "GET", "/balance");
    expect("unknown key is 401 invalid_api_key", bogus.status === 401 && (await bogus.json()).error.code === "invalid_api_key");
    const malformed = await call("not-a-key", "GET", "/balance");
    expect("malformed key is rejected like a missing one", malformed.status === 401);
    const rev = await call(revoked.secret, "GET", "/charges");
    expect("revoked key is 401 api_key_revoked", rev.status === 401 && (await rev.json()).error.code === "api_key_revoked");
    const exp = await call(expired.secret, "GET", "/charges");
    expect("expired key is 401 api_key_expired", exp.status === 401 && (await exp.json()).error.code === "api_key_expired");

    // ── authorization
    const ok = await call(reader.secret, "GET", "/charges");
    expect("valid key with the scope gets 200 and data", ok.status === 200 && (await ok.json()).data.length === 5);
    expect("every response carries a request id", /^req_[0-9a-f]{12}$/.test(ok.headers.get("x-request-id") ?? ""));
    expect("rate-limit headers are present", ok.headers.get("x-ratelimit-limit") === "30" && Number(ok.headers.get("x-ratelimit-remaining")) <= 29);
    const noScope = await call(reader.secret, "POST", "/charges", { amount: 500, currency: "usd" });
    const noScopeBody = await noScope.json();
    expect("write without the write scope is 403 insufficient_scope", noScope.status === 403 && noScopeBody.error.required_scope === "charges:write");
    const writeNoRead = await call(writer.secret, "GET", "/charges");
    expect("write scope does NOT imply read", writeNoRead.status === 403);
    const created = await call(writer.secret, "POST", "/charges", { amount: 2400, currency: "usd" });
    expect("write scope can create a charge (201)", created.status === 201);
    const live200 = await call(live.secret, "GET", "/balance");
    expect("a live key sees livemode true", (await live200.json()).livemode === true);

    // ── validation
    const badJson = await call(writer.secret, "POST", "/charges", "{oops");
    expect("invalid JSON is 400", badJson.status === 400);
    const badField = await call(writer.secret, "POST", "/charges", { amount: 1, currency: "usd" });
    const badFieldBody = await badField.json();
    expect("invalid field is 422 and names the field", badField.status === 422 && badFieldBody.error.field === "amount");
    const huge = await call(writer.secret, "POST", "/charges", "x".repeat(120_000));
    expect("oversized body is 413", huge.status === 413);
    const missing = await call(reader.secret, "GET", "/nothing-here");
    expect("unknown resource is 404, not 403", missing.status === 404);

    // ── simulation
    const sim = await call(reader.secret, "GET", "/balance?simulate=503");
    expect("?simulate=503 returns a clearly simulated 503", sim.status === 503 && (await sim.json()).error.code === "simulated_server_error");
    const t0 = Date.now();
    await call(reader.secret, "GET", "/balance?delay=800");
    expect("?delay=800 really waits", Date.now() - t0 >= 780);

    // ── rate limit: 30 per clock minute per key, enforced atomically
    // Fixed windows reset on the minute, so start early in a fresh minute to keep the test deterministic.
    const secs = new Date().getUTCSeconds();
    if (secs > 25) { console.log(`(waiting ${61 - secs}s for a fresh rate-limit window)`); await sleep((61 - secs) * 1000); }
    let first429 = -1;
    let retryAfter: string | null = null;
    for (let i = 1; i <= 34; i++) {
      const res = await call(limited.secret, "GET", "/balance");
      if (res.status === 429 && first429 < 0) { first429 = i; retryAfter = res.headers.get("retry-after"); }
    }
    expect(`the 31st request in a minute is 429 (got first 429 at #${first429})`, first429 === 31, `first429=${first429}`);
    expect("429 includes an accurate Retry-After (1-60s)", Number(retryAfter) >= 1 && Number(retryAfter) <= 60, `retry-after=${retryAfter}`);

    // The race the old count-the-logs design lost: 40 requests fired at once. Exactly 30 may succeed.
    const burst = await mkKey("burst", ["balance:read"]);
    const results = await Promise.all(Array.from({ length: 40 }, () => call(burst.secret, "GET", "/balance").then((r) => r.status)));
    const okCount = results.filter((s) => s === 200).length;
    const limitedCount = results.filter((s) => s === 429).length;
    expect(`40 PARALLEL requests: exactly 30 succeed and 10 are limited (got ${okCount}/${limitedCount})`, okCount === 30 && limitedCount === 10);

    // ── what was logged
    await sleep(1500); // logging happens after the response is sent
    const readerLogs = await logsFor(reader.id);
    expect("every authenticated request was logged, exactly once (5 requests, 5 rows)", readerLogs.length === 5, `got ${readerLogs.length}`);
    expect("the 403 and the simulated 503 are in the logs too", readerLogs.some((l) => l.status === 403) && readerLogs.some((l) => l.status === 503));
    const revokedLogs = await logsFor(revoked.id);
    expect("a revoked key's 401 is logged (that is the request people look for)", revokedLogs.length === 1 && revokedLogs[0].status === 401);

    const everything = JSON.stringify([...readerLogs, ...revokedLogs, ...(await logsFor(writer.id))]);
    expect("NO API key secret appears anywhere in any log row", ![reader, writer, revoked].some((k) => everything.includes(k.secret)));
    expect("the Authorization header is stored as [redacted]", readerLogs.every((l) => (l.request_headers as Record<string, string>).authorization === "[redacted]"));
    const bodyLog = (await logsFor(writer.id)).find((l) => l.status === 201);
    expect("request and response bodies are captured", bodyLog?.request_body?.includes("2400") === true && bodyLog?.response_body?.includes("succeeded") === true);

    const limitedLogs = await logsFor(limited.id);
    expect("the 429s were logged as well", limitedLogs.filter((l) => l.status === 429).length >= 3, `429s=${limitedLogs.filter((l) => l.status === 429).length}`);
    const { data: keyRow } = await admin.from("api_keys").select("last_used_at").eq("id", reader.id).single();
    expect("last_used_at was updated for the key", keyRow?.last_used_at !== null && Date.now() - new Date(keyRow!.last_used_at!).getTime() < 60_000);
  } finally {
    await admin.from("request_logs").delete().in("api_key_id", made);
    await admin.from("api_keys").delete().in("id", made);
  }

  console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll API checks passed");
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
