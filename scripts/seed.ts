/**
 * Seeds a demo user and three workspaces of realistic data.
 * Idempotent: re-running wipes and rebuilds the demo workspaces only.
 * Usage: pnpm db:seed   (needs the migration applied first)
 */
import { createClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "node:crypto";
import type { Database, HttpMethod } from "../src/lib/supabase/types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const email = process.env.DEMO_EMAIL;
const password = process.env.DEMO_PASSWORD;
if (!url || !secret || !email || !password) throw new Error("Missing env: run via `pnpm db:seed`");

const db = createClient<Database>(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

// Deterministic PRNG so every seed produces the same dashboard.
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(42);
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
const between = (a: number, b: number) => Math.floor(a + rand() * (b - a));
/** Throws on a Supabase error and narrows `data` to non-null (insert without select returns null). */
const check = <T,>(label: string, res: { data: T; error: { message: string } | null }): NonNullable<T> => {
  if (res.error) throw new Error(`${label}: ${res.error.message}`);
  return res.data as NonNullable<T>;
};

const SLUGS = ["acme", "northwind", "sandbox"];
const SPECS = [
  { slug: "acme", name: "Acme Payments", plan: "pro" as const, scale: 1, logs: 700 },
  { slug: "northwind", name: "Northwind Labs", plan: "team" as const, scale: 0.4, logs: 220 },
  { slug: "sandbox", name: "Personal sandbox", plan: "free" as const, scale: 0.05, logs: 60 },
];

const ROUTES: readonly [HttpMethod, string, number][] = [
  ["POST", "/v1/charges", 20],
  ["GET", "/v1/charges", 10],
  ["GET", "/v1/customers/cus_{id}", 18],
  ["POST", "/v1/customers", 6],
  ["GET", "/v1/invoices?limit=50", 12],
  ["POST", "/v1/webhooks/replay", 3],
  ["GET", "/v1/events/evt_{id}", 8],
  ["PUT", "/v1/keys/key_{id}/rotate", 2],
  ["POST", "/v1/payouts", 5],
  ["GET", "/v1/balance", 16],
];
const WEIGHTED = ROUTES.flatMap((r) => Array<(typeof ROUTES)[number]>(r[2]).fill(r));
const AGENTS = ["curl/8.7.1", "axios/1.7.2", "python-requests/2.32", "stripe-node/16.2", "Go-http-client/2.0", "PostmanRuntime/7.39"];
const id = () => randomBytes(3).toString("hex");

function status() {
  const r = rand();
  if (r < 0.9) return pick([200, 200, 200, 201, 204]);
  if (r < 0.94) return 404;
  if (r < 0.96) return 401;
  if (r < 0.975) return 422;
  if (r < 0.985) return 429;
  return pick([500, 502, 503]);
}

async function main() {
  // 1. demo user
  const listed = await db.auth.admin.listUsers({ perPage: 200 });
  if (listed.error) throw listed.error;
  let user = listed.data.users.find((u) => u.email === email);
  if (!user) {
    const created = await db.auth.admin.createUser({ email, password, email_confirm: true });
    if (created.error) throw created.error;
    user = created.data.user;
  } else {
    await db.auth.admin.updateUserById(user.id, { password, email_confirm: true });
  }
  const userId = user.id;
  console.log("demo user", email);

  // 2. wipe previous demo workspaces (cascades to everything below)
  check("wipe", await db.from("workspaces").delete().in("slug", SLUGS));

  for (const spec of SPECS) {
    const ws = check("workspace", await db.from("workspaces").insert({ slug: spec.slug, name: spec.name, plan: spec.plan, created_by: userId }).select().single());
    check("member", await db.from("workspace_members").insert({ workspace_id: ws.id, user_id: userId, role: "owner" }));

    // 3. keys: the secret is random and discarded, only its hash is stored
    const keyDefs = [
      ["Production backend", "live", ["balance:read", "charges:write", "customers:read", "events:read"]],
      ["Checkout widget", "live", ["charges:write"]],
      ["Analytics export", "live", ["balance:read", "events:read", "invoices:read"]],
      ["Staging", "test", ["charges:write", "customers:write", "events:read"]],
      ["Old mobile app", "live", ["charges:write"]],
    ] as const;
    const keys = check(
      "keys",
      await db
        .from("api_keys")
        .insert(
          keyDefs.map(([name, environment, scopes], i) => {
            const raw = `sk_${environment}_${randomBytes(24).toString("base64url")}`;
            return {
              workspace_id: ws.id,
              created_by: userId,
              name,
              environment,
              prefix: raw.slice(0, 12),
              key_hash: createHash("sha256").update(raw).digest("hex"),
              scopes: [...scopes],
              expires_at: i === 3 ? new Date(Date.now() + 14 * 864e5).toISOString() : null,
            };
          }),
        )
        .select("id"),
    );
    // revoke the last key so the list shows both states
    check("revoke", await db.from("api_keys").update({ revoked_at: new Date(Date.now() - 3 * 864e5).toISOString() }).eq("id", keys[4].id));

    // 4. request logs over the last 30 days, denser when recent
    const now = Date.now();
    const rows = Array.from({ length: spec.logs }, () => {
      const [method, path] = pick(WEIGHTED);
      const code = status();
      const age = Math.pow(rand(), 2) * 30 * 864e5;
      const slow = code >= 500 ? between(900, 4000) : between(18, 320);
      return {
        workspace_id: ws.id,
        api_key_id: pick(keys.slice(0, 4)).id,
        method,
        path: path.replace("{id}", id()),
        status: code,
        latency_ms: slow,
        ip: `${between(11, 220)}.${between(0, 255)}.${between(0, 255)}.${between(1, 254)}`,
        user_agent: pick(AGENTS),
        request_headers: { "content-type": "application/json", "x-request-id": `req_${id()}${id()}` },
        request_body: method === "POST" || method === "PUT" ? JSON.stringify({ amount: between(500, 90000), currency: "usd" }) : null,
        response_body: code >= 400 ? JSON.stringify({ error: { code: code === 429 ? "rate_limited" : code >= 500 ? "internal_error" : "invalid_request", message: "See docs for details." } }) : JSON.stringify({ ok: true }),
        created_at: new Date(now - age).toISOString(),
      };
    });
    for (let i = 0; i < rows.length; i += 200) check("logs", await db.from("request_logs").insert(rows.slice(i, i + 200)));
    // Keys that took traffic show it: last_used_at is the newest log per key.
    for (const k of keys.slice(0, 4)) {
      const mine = rows.filter((r) => r.api_key_id === k.id).map((r) => r.created_at).sort();
      if (mine.length) check("last_used", await db.from("api_keys").update({ last_used_at: mine[mine.length - 1] }).eq("id", k.id));
    }

    // 5. 60 days of rollups with a weekday rhythm (two 30-day periods, so comparison has data)
    const usage = Array.from({ length: 60 }, (_, d) => {
      const day = new Date(now - (59 - d) * 864e5);
      const weekend = [0, 6].includes(day.getUTCDay());
      const base = (weekend ? 5200 : 9800) * spec.scale * (0.85 + rand() * 0.3) * (1 + d / 120);
      const requests = Math.round(base);
      return {
        workspace_id: ws.id,
        day: day.toISOString().slice(0, 10),
        requests,
        errors: Math.round(requests * (0.012 + rand() * 0.02)),
        p50_ms: between(38, 62),
        p95_ms: between(180, 340),
      };
    });
    check("usage", await db.from("usage_daily").insert(usage));

    // 6. webhooks and deliveries
    const hooks = check(
      "hooks",
      await db
        .from("webhook_endpoints")
        .insert([
          { workspace_id: ws.id, url: "https://hooks.acme-shop.dev/stripe", description: "Order fulfilment", events: ["charge.succeeded", "charge.failed"], enabled: true, secret: `whsec_${randomBytes(18).toString("hex")}`, secret_last4: id().slice(0, 4) },
          { workspace_id: ws.id, url: "https://ops.example.com/conduit", description: "Ops alerts", events: ["key.rotated", "payout.failed"], enabled: true, secret: `whsec_${randomBytes(18).toString("hex")}`, secret_last4: id().slice(0, 4) },
          { workspace_id: ws.id, url: "https://staging.example.com/hooks", description: "Staging mirror", events: ["charge.succeeded"], enabled: false, secret: `whsec_${randomBytes(18).toString("hex")}`, secret_last4: id().slice(0, 4) },
        ])
        .select("id, events"),
    );
    const deliveries = Array.from({ length: Math.round(60 * Math.max(spec.scale, 0.2)) }, () => {
      const h = pick(hooks);
      const ok = rand() < 0.88;
      return {
        endpoint_id: h.id,
        workspace_id: ws.id,
        event_type: pick(h.events),
        payload: { id: `evt_${id()}`, livemode: true, data: { amount: between(500, 90000) } },
        status_code: ok ? 200 : pick([500, 502, 504, 410]),
        response_ms: ok ? between(40, 400) : between(1200, 10000),
        attempt: ok ? 1 : between(1, 4),
        error: ok ? null : "Endpoint returned a non-2xx response",
        created_at: new Date(now - rand() * 5 * 864e5).toISOString(),
      };
    });
    check("deliveries", await db.from("webhook_deliveries").insert(deliveries));
    console.log(`seeded ${spec.slug}: ${keys.length} keys, ${rows.length} logs, 60 usage days, ${hooks.length} endpoints`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
