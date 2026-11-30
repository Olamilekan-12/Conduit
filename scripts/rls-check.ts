/**
 * Attacks the live policies as real signed-in users. Fails loudly if any boundary leaks.
 * Usage: pnpm db:test-rls   (run after `pnpm db:seed`)
 */
import { createClient } from "@supabase/supabase-js";
import { API_KEY_COLUMNS, type Database } from "../src/lib/supabase/types";
import { DEFAULT_FILTERS } from "../src/lib/logs/filters";
import { fetchLogs, PAGE_SIZE, type LogCursor } from "../src/lib/logs/query";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secret = process.env.SUPABASE_SECRET_KEY!;
const demoEmail = process.env.DEMO_EMAIL!;
const demoPassword = process.env.DEMO_PASSWORD!;

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient<Database>(url, secret, opts);

let failed = 0;
function expect(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${ok ? "" : `  ${detail}`}`);
  if (!ok) failed++;
}

/** A genuine RLS/privilege denial (42501). Any other error, such as a recursion bug, must NOT count as a pass. */
const denied = (e: { code?: string } | null | undefined) => e?.code === "42501";

async function signedIn(email: string, password: string) {
  const c = createClient<Database>(url, anon, opts);
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`sign in ${email}: ${error.message}`);
  return c;
}

async function main() {
  const outsiderEmail = `outsider+${Date.now()}@conduit.test`;
  const viewerEmail = `viewer+${Date.now()}@conduit.test`;
  const pw = `Test-${Math.random().toString(36).slice(2)}-9`;
  const mk = async (email: string) => {
    const r = await admin.auth.admin.createUser({ email, password: pw, email_confirm: true });
    if (r.error) throw r.error;
    return r.data.user.id;
  };
  const outsiderId = await mk(outsiderEmail);
  const viewerId = await mk(viewerEmail);

  try {
    const { data: acme } = await admin.from("workspaces").select("id").eq("slug", "acme").single();
    if (!acme) throw new Error("run pnpm db:seed first");
    await admin.from("workspace_members").insert({ workspace_id: acme.id, user_id: viewerId, role: "viewer" });

    const owner = await signedIn(demoEmail, demoPassword);
    const outsider = await signedIn(outsiderEmail, pw);
    const viewer = await signedIn(viewerEmail, pw);

    // ── anonymous
    const anonymous = createClient<Database>(url, anon, opts);
    const a = await anonymous.from("workspaces").select("id");
    expect("anon cannot read workspaces", !!a.error || (a.data ?? []).length === 0, JSON.stringify(a.data));

    // ── owner (demo user)
    const ws = await owner.from("workspaces").select("slug");
    expect("owner sees their 3 workspaces", ws.data?.length === 3, JSON.stringify(ws));
    const keys = await owner.from("api_keys").select(API_KEY_COLUMNS).eq("workspace_id", acme.id);
    // "At least the seeded five": real use (a generated tester key, say) adds more, and that must not fail a security check.
    const seededNames = ["Production backend", "Checkout widget", "Analytics export", "Staging", "Old mobile app"];
    expect("owner reads key list via allowed columns (all seeded keys present)", seededNames.every((n) => keys.data?.some((k) => k.name === n)), keys.error?.message);
    const hash = await owner.from("api_keys").select("key_hash").eq("workspace_id", acme.id);
    expect("owner CANNOT select key_hash (column grant)", denied(hash.error), JSON.stringify(hash.data?.slice(0, 1)));
    const star = await owner.from("api_keys").select("*").limit(1);
    expect("select * on api_keys is refused", denied(star.error));
    const secretCol = await owner.from("webhook_endpoints").select("secret").limit(1);
    expect("owner CANNOT select webhook secret", denied(secretCol.error));
    const logsIns = await owner.from("request_logs").insert({
      workspace_id: acme.id, api_key_id: null, method: "GET", path: "/forged", status: 200, latency_ms: 1,
      ip: null, user_agent: null, request_headers: {}, request_body: null, response_body: null,
    });
    expect("owner CANNOT forge request logs", denied(logsIns.error));
    const del = await owner.from("api_keys").delete().eq("workspace_id", acme.id).select("id");
    expect("nobody can delete api keys (revoke only)", denied(del.error));
    const created = await owner.from("api_keys").insert({
      workspace_id: acme.id, name: "rls-test", environment: "test", prefix: "sk_test_xxxx", key_hash: `h-${Date.now()}`,
    }).select("id, created_by").single();
    expect("owner can create a key and created_by defaults to them", !!created.data?.id && !!created.data.created_by, created.error?.message);
    const spoof = await owner.from("api_keys").insert({
      workspace_id: acme.id, name: "spoof", environment: "test", prefix: "sk_test_yyyy", key_hash: `h2-${Date.now()}`, created_by: outsiderId,
    });
    expect("owner CANNOT attribute a key to someone else", denied(spoof.error));
    const rpc = await owner.rpc("create_workspace", { p_name: "RLS Scratch", p_slug: `rls-scratch-${Date.now() % 100000}` });
    expect("create_workspace() makes caller the owner", !rpc.error && !!rpc.data, rpc.error?.message);
    if (rpc.data) await admin.from("workspaces").delete().eq("id", rpc.data.id);

    // ── usage_by_key (SECURITY INVOKER): RLS decides what is counted
    const since = new Date(Date.now() - 30 * 864e5).toISOString();
    const mine = await owner.rpc("usage_by_key", { p_workspace: acme.id, p_since: since });
    expect("owner gets per-key usage for their workspace", !mine.error && (mine.data?.length ?? 0) > 0, mine.error?.message);
    const theirs = await outsider.rpc("usage_by_key", { p_workspace: acme.id, p_since: since });
    expect("outsider gets NO per-key usage for acme", !theirs.error && (theirs.data ?? []).length === 0, JSON.stringify(theirs.data?.slice(0, 1)));
    const anonRpc = await anonymous.rpc("usage_by_key", { p_workspace: acme.id, p_since: since });
    expect("anon cannot call usage_by_key at all", denied(anonRpc.error), JSON.stringify(anonRpc.error));

    // ── keyset pagination integrity: every page, no gaps, no duplicates, strict order
    const since30 = new Date(Date.now() - 30 * 864e5).toISOString();
    const walked: { id: number; created_at: string }[] = [];
    let cursor: LogCursor | null = null;
    let pages = 0;
    do {
      const page = await fetchLogs(owner, acme.id, { ...DEFAULT_FILTERS, range: "30d" }, since30, cursor);
      walked.push(...page.rows);
      cursor = page.next;
      pages++;
    } while (cursor && pages < 100);
    const { count: truth } = await admin.from("request_logs").select("id", { count: "exact", head: true }).eq("workspace_id", acme.id).gte("created_at", since30);
    expect(`pagination walks every row exactly once (${walked.length} rows, ${pages} pages)`, walked.length === truth && new Set(walked.map((r) => r.id)).size === walked.length, `walked ${walked.length} vs ${truth}`);
    const ordered = walked.every((r, i) => i === 0 || walked[i - 1].created_at > r.created_at || (walked[i - 1].created_at === r.created_at && walked[i - 1].id > r.id));
    expect("pages are in strictly descending (created_at, id) order", ordered);
    expect(`page size is ${PAGE_SIZE}`, pages > 1 && walked.length > PAGE_SIZE);
    const outsiderPage = await fetchLogs(outsider, acme.id, DEFAULT_FILTERS, since30);
    expect("outsider paginating acme gets zero rows", outsiderPage.rows.length === 0 && outsiderPage.next === null);

    // ── webhooks: boundaries on the tables the delivery engine writes to
    const { data: hook } = await admin.from("webhook_endpoints").select("id").eq("workspace_id", acme.id).limit(1).single();
    const forged = await owner.from("webhook_deliveries").insert({ endpoint_id: hook!.id, workspace_id: acme.id, event_type: "charge.succeeded", payload: {}, status_code: 200, response_ms: 1, attempt: 1, error: null });
    expect("owner CANNOT forge a delivery record (machine-written only)", denied(forged.error), JSON.stringify(forged.error));
    const overwrite = await owner.from("webhook_endpoints").update({ secret: "whsec_chosen_by_attacker" } as never).eq("id", hook!.id).select("id");
    expect("owner CANNOT overwrite a signing secret from the browser (column grant)", denied(overwrite.error), JSON.stringify(overwrite));
    const insecure = await owner.from("webhook_endpoints").insert({ workspace_id: acme.id, url: "http://evil.example.com/x", events: ["charge.succeeded"], secret: "whsec_x", secret_last4: "x000" });
    expect("database rejects a non-https endpoint URL even if the app check is bypassed", insecure.error?.code === "23514", JSON.stringify(insecure.error));
    const hooksOut = await outsider.from("webhook_endpoints").select("id").eq("workspace_id", acme.id);
    expect("outsider reads 0 webhook endpoints", (hooksOut.data ?? []).length === 0);
    const deliveriesOut = await outsider.from("webhook_deliveries").select("id").eq("workspace_id", acme.id);
    expect("outsider reads 0 deliveries", (deliveriesOut.data ?? []).length === 0);
    const viewerHook = await viewer.from("webhook_endpoints").insert({ workspace_id: acme.id, url: "https://hooks.example.com/v", events: ["charge.succeeded"], secret: "whsec_v", secret_last4: "v000" });
    expect("viewer CANNOT create an endpoint", denied(viewerHook.error), JSON.stringify(viewerHook.error));
    const viewerEdit = await viewer.from("webhook_endpoints").update({ enabled: false }).eq("id", hook!.id).select("id");
    expect("viewer CANNOT edit an endpoint", (viewerEdit.data ?? []).length === 0);

    // ── saved requests (shared library) and the rate-limit counter
    const mkSaved = (c: typeof owner, name: string) => c.from("saved_requests").insert({ workspace_id: acme.id, name, method: "GET", path: "/balance" }).select("id, created_by").single();
    const ownerSaved = await mkSaved(owner, "rls-saved-owner");
    expect("owner can save a request and it is attributed to them", !!ownerSaved.data?.id && !!ownerSaved.data.created_by, ownerSaved.error?.message);
    const viewerSaved = await mkSaved(viewer, "rls-saved-viewer");
    expect("viewer CANNOT save a request", denied(viewerSaved.error), JSON.stringify(viewerSaved.error));
    const outsiderSaved = await mkSaved(outsider, "rls-saved-outsider");
    expect("outsider CANNOT save into acme", denied(outsiderSaved.error), JSON.stringify(outsiderSaved.error));
    const viewerSees = await viewer.from("saved_requests").select("id").eq("workspace_id", acme.id);
    expect("viewer CAN read the shared library", (viewerSees.data ?? []).some((r) => r.id === ownerSaved.data?.id));
    const outsiderSees = await outsider.from("saved_requests").select("id").eq("workspace_id", acme.id);
    expect("outsider reads 0 saved requests", (outsiderSees.data ?? []).length === 0);
    const viewerDel = await viewer.from("saved_requests").delete().eq("id", ownerSaved.data!.id).select("id");
    expect("viewer CANNOT delete someone else's saved request", (viewerDel.data ?? []).length === 0);
    const spoofSaved = await owner.from("saved_requests").insert({ workspace_id: acme.id, name: "spoof", method: "GET", path: "/x", created_by: outsiderId } as never);
    expect("owner CANNOT attribute a saved request to someone else", denied(spoofSaved.error), JSON.stringify(spoofSaved.error));
    for (const bad of ["//evil.example.com", "/\\evil.example.com", "/has space", "no-leading-slash"]) {
      const r = await owner.from("saved_requests").insert({ workspace_id: acme.id, name: "evil", method: "GET", path: bad });
      expect(`database rejects the saved path ${JSON.stringify(bad)}`, r.error?.code === "23514", JSON.stringify(r.error));
    }
    const okPath = await owner.from("saved_requests").insert({ workspace_id: acme.id, name: "evil", method: "GET", path: "/charges?limit=2" });
    expect("database still accepts a normal path with a query string", !okPath.error, JSON.stringify(okPath.error));
    await admin.from("saved_requests").delete().in("name", ["rls-saved-owner", "rls-saved-viewer", "rls-saved-outsider", "spoof", "evil"]);

    const { data: someKey } = await admin.from("api_keys").select("id").eq("workspace_id", acme.id).limit(1).single();
    const limiterRead = await owner.from("api_rate_limits" as never).select("*");
    expect("members cannot read the rate-limit table", denied(limiterRead.error) || (limiterRead.data ?? []).length === 0, JSON.stringify(limiterRead.error));
    const limiterCall = await owner.rpc("hit_rate_limit", { p_key: someKey!.id });
    expect("members cannot call hit_rate_limit (cannot burn another key's quota)", denied(limiterCall.error), JSON.stringify(limiterCall.error));
    const limiterAnon = await anonymous.rpc("hit_rate_limit", { p_key: someKey!.id });
    expect("anon cannot call hit_rate_limit", denied(limiterAnon.error), JSON.stringify(limiterAnon.error));

    // ── member management: owners can, others cannot (these exercise the UPDATE/DELETE/INSERT policies)
    const addOwnerOk = await owner.from("workspace_members").insert({ workspace_id: acme.id, user_id: outsiderId, role: "member" });
    expect("owner CAN add a member", !addOwnerOk.error, JSON.stringify(addOwnerOk.error));
    const promote = await owner.from("workspace_members").update({ role: "admin" }).eq("workspace_id", acme.id).eq("user_id", outsiderId).select("role");
    expect("owner CAN change a member's role", promote.data?.[0]?.role === "admin", JSON.stringify(promote.error));
    const selfPromote = await outsider.from("workspace_members").update({ role: "owner" }).eq("workspace_id", acme.id).eq("user_id", outsiderId).select("role");
    expect("admin CANNOT promote themselves to owner", (selfPromote.data ?? []).length === 0, JSON.stringify(selfPromote));
    const removeOk = await owner.from("workspace_members").delete().eq("workspace_id", acme.id).eq("user_id", outsiderId).select("user_id");
    expect("owner CAN remove a member", removeOk.data?.length === 1, JSON.stringify(removeOk.error));

    // ── outsider: no membership anywhere
    const o1 = await outsider.from("workspaces").select("id");
    expect("outsider sees 0 workspaces", (o1.data ?? []).length === 0, JSON.stringify(o1.data));
    for (const t of ["request_logs", "usage_daily", "webhook_deliveries"] as const) {
      const r = await outsider.from(t).select("workspace_id").limit(5);
      expect(`outsider reads 0 rows from ${t}`, (r.data ?? []).length === 0, JSON.stringify(r.data));
    }
    const ok = await outsider.from("api_keys").select("id").eq("workspace_id", acme.id);
    expect("outsider sees 0 keys in acme", (ok.data ?? []).length === 0);
    const oins = await outsider.from("api_keys").insert({
      workspace_id: acme.id, name: "intruder", environment: "live", prefix: "sk_live_zzzz", key_hash: `h3-${Date.now()}`,
    });
    expect("outsider CANNOT create a key in acme", denied(oins.error));
    const join = await outsider.from("workspace_members").insert({ workspace_id: acme.id, user_id: outsiderId, role: "owner" });
    expect("outsider CANNOT add themselves to acme as owner", denied(join.error), JSON.stringify(join.error));
    const upd = await outsider.from("api_keys").update({ name: "pwned" }).eq("workspace_id", acme.id).select("id");
    expect("outsider update affects 0 rows", (upd.data ?? []).length === 0);

    // ── viewer: can read, cannot write
    const v1 = await viewer.from("api_keys").select("id").eq("workspace_id", acme.id);
    expect("viewer can read acme keys", (v1.data ?? []).length >= 5);
    const v2 = await viewer.from("api_keys").insert({
      workspace_id: acme.id, name: "viewer-key", environment: "test", prefix: "sk_test_vvvv", key_hash: `h4-${Date.now()}`,
    });
    expect("viewer CANNOT create keys", denied(v2.error));
    const v3 = await viewer.from("api_keys").update({ revoked_at: new Date().toISOString() }).eq("workspace_id", acme.id).select("id");
    expect("viewer CANNOT revoke keys", (v3.data ?? []).length === 0);
    const v4 = await viewer.from("webhook_endpoints").delete().eq("workspace_id", acme.id).select("id");
    expect("viewer CANNOT delete webhook endpoints", (v4.data ?? []).length === 0);
  } finally {
    await admin.from("api_keys").delete().in("name", ["rls-test"]);
    await admin.auth.admin.deleteUser(outsiderId);
    await admin.auth.admin.deleteUser(viewerId);
  }

  console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll RLS checks passed");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
