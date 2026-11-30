import { ALL_EVENTS } from "@/config/events";
import { deliveryState, endpointHealth, groupByEndpoint } from "./health";
import { endpointSchema } from "./schema";
import { signPayload, signatureHeader, verifySignature } from "./sign";
import { isPrivateIp, resolvesToPublicOnly, validateWebhookUrl } from "./url";

describe("signing", () => {
  const secret = "whsec_test_secret";
  const body = '{"id":"evt_1","type":"charge.succeeded"}';
  const now = 1_800_000_000;

  it("is deterministic and bound to the timestamp", () => {
    expect(signPayload(secret, now, body)).toBe(signPayload(secret, now, body));
    expect(signPayload(secret, now, body)).not.toBe(signPayload(secret, now + 1, body));
    expect(signPayload(secret, now, body)).toMatch(/^[0-9a-f]{64}$/);
  });
  it("round-trips through the header format", () => {
    expect(verifySignature(secret, body, signatureHeader(secret, body, now), 300, now)).toEqual({ ok: true });
  });
  it("rejects a tampered body, a wrong secret and a stale timestamp", () => {
    const header = signatureHeader(secret, body, now);
    expect(verifySignature(secret, body + " ", header, 300, now)).toEqual({ ok: false, reason: "mismatch" });
    expect(verifySignature("other", body, header, 300, now)).toEqual({ ok: false, reason: "mismatch" });
    expect(verifySignature(secret, body, header, 300, now + 301)).toEqual({ ok: false, reason: "stale" });
  });
  it("rejects malformed headers without throwing", () => {
    for (const bad of ["", "garbage", "t=abc,v1=zz", `t=${now}`, `t=${now},v1=${"0".repeat(10)}`]) {
      expect(verifySignature(secret, body, bad, 300, now)).toEqual({ ok: false, reason: "malformed" });
    }
  });
});

describe("isPrivateIp", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "::1", "::", "fe80::1", "fc00::1", "fd12:3456::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:10.0.0.1"])("treats %s as private", (ip) => {
    expect(isPrivateIp(ip)).toBe(true);
  });
  it.each(["8.8.8.8", "1.1.1.1", "172.15.0.1", "172.32.0.1", "93.184.216.34", "2606:4700:4700::1111", "::ffff:8.8.8.8"])("allows public %s", (ip) => {
    expect(isPrivateIp(ip)).toBe(false);
  });
  it("refuses things that are not IPs", () => {
    expect(isPrivateIp("example.com")).toBe(true);
  });
});

describe("validateWebhookUrl", () => {
  const ok = (u: string, o = {}) => validateWebhookUrl(u, o).ok;
  it("accepts a normal https endpoint", () => {
    expect(ok("https://hooks.example.com/stripe")).toBe(true);
    expect(ok("https://hooks.example.com:8443/x")).toBe(true);
  });
  it.each([
    ["http://hooks.example.com", "plain http"],
    ["ftp://hooks.example.com", "other scheme"],
    ["https://user:pass@hooks.example.com", "embedded credentials"],
    ["https://localhost/x", "localhost"],
    ["https://app.localhost/x", ".localhost"],
    ["https://db.internal/x", ".internal"],
    ["https://printer.local/x", ".local"],
    ["https://intranet/x", "single-label host"],
    ["https://127.0.0.1/x", "loopback literal"],
    ["https://169.254.169.254/latest/meta-data", "cloud metadata"],
    ["https://10.0.0.5/x", "private literal"],
    ["https://[::1]/x", "ipv6 loopback"],
    ["https://[::ffff:127.0.0.1]/x", "ipv4-mapped loopback"],
    ["https://2130706433/x", "decimal-encoded 127.0.0.1"],
    ["https://0x7f.0.0.1/x", "hex-encoded loopback"],
    ["https://0177.0.0.1/x", "octal-encoded loopback"],
    ["https://127.1/x", "shorthand loopback"],
    ["https://example.com:22/x", "odd port"],
    ["not a url", "garbage"],
    ["", "empty"],
  ])("rejects %s (%s)", (u) => {
    expect(ok(u)).toBe(false);
  });
  it("only lets localhost through in development mode, and still blocks credentials", () => {
    expect(ok("http://localhost:3000/api/demo-receiver")).toBe(false);
    expect(ok("http://localhost:3000/api/demo-receiver", { allowLocal: true })).toBe(true);
    expect(ok("http://admin:x@localhost:3000/", { allowLocal: true })).toBe(false);
    expect(ok("https://10.0.0.5/x", { allowLocal: true })).toBe(false);
  });
  it("rejects absurdly long URLs", () => {
    expect(ok(`https://example.com/${"a".repeat(3000)}`)).toBe(false);
  });
});

describe("endpointSchema", () => {
  const base = { url: "https://hooks.example.com/x", description: "Orders", events: ["charge.succeeded"] };
  it("accepts a valid endpoint and trims fields", () => {
    expect(endpointSchema.parse({ ...base, url: "  https://hooks.example.com/x  " }).url).toBe("https://hooks.example.com/x");
  });
  it.each([
    [{ events: [] }, "Pick at least one event"],
    [{ events: ["root.everything"] }, "Unknown event"],
    [{ url: "http://insecure.example.com" }, "Webhook URLs must use https."],
    [{ url: "" }, "Enter the URL that should receive events"],
  ])("rejects %j", (patch, message) => {
    const r = endpointSchema.safeParse({ ...base, ...patch });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe(message);
  });
  it("accepts every event in the catalogue", () => {
    expect(endpointSchema.safeParse({ ...base, events: ALL_EVENTS }).success).toBe(true);
  });
});

describe("health", () => {
  const d = (code: number | null) => ({ status_code: code });
  it("classifies deliveries: only 2xx counts, null (no response) is a failure", () => {
    expect(deliveryState(d(200))).toBe("delivered");
    expect(deliveryState(d(204))).toBe("delivered");
    expect(deliveryState(d(301))).toBe("failed");
    expect(deliveryState(d(500))).toBe("failed");
    expect(deliveryState(d(null))).toBe("failed");
  });
  it("has no opinion without data", () => {
    expect(endpointHealth([])).toMatchObject({ tone: "none", rate: null, lastState: null });
  });
  it("grades by recent success rate and reports the latest outcome", () => {
    expect(endpointHealth([d(200), d(200), d(200), d(200), d(200), d(200), d(200), d(200), d(200), d(200)]).tone).toBe("ok");
    expect(endpointHealth([d(500), d(200), d(200), d(200), d(200), d(200), d(200), d(200), d(200), d(200)])).toMatchObject({ tone: "ok", lastState: "failed" });
    expect(endpointHealth([d(200), d(500)]).tone).toBe("warn");
    expect(endpointHealth([d(500), d(null), d(200)]).tone).toBe("danger");
  });
  it("only looks at the window, newest first", () => {
    const rows = [...Array(20).fill(d(200)), ...Array(30).fill(d(500))];
    expect(endpointHealth(rows).rate).toBe(1);
  });
  it("groups a flat list by endpoint keeping order", () => {
    const g = groupByEndpoint([{ endpoint_id: "a", n: 1 }, { endpoint_id: "b", n: 2 }, { endpoint_id: "a", n: 3 }]);
    expect(g.get("a")?.map((r) => r.n)).toEqual([1, 3]);
    expect(g.get("b")?.length).toBe(1);
  });
});

describe("resolvesToPublicOnly (the defence against hostnames that point inward)", () => {
  const lookup = (...addrs: string[]) => async () => addrs.map((address) => ({ address }));
  it("accepts a host that resolves only to public addresses", async () => {
    expect(await resolvesToPublicOnly("hooks.example.com", lookup("93.184.216.34", "2606:4700:4700::1111"))).toEqual({ ok: true });
  });
  it("blocks a public-looking name that resolves to the cloud metadata address", async () => {
    // e.g. 169.254.169.254.nip.io: valid syntax, hostile destination
    const r = await resolvesToPublicOnly("169.254.169.254.nip.io", lookup("169.254.169.254"));
    expect(r).toMatchObject({ ok: false });
  });
  it("blocks if ANY answer is private, so mixed DNS records cannot smuggle one through", async () => {
    expect((await resolvesToPublicOnly("rebind.example.com", lookup("93.184.216.34", "10.0.0.7"))).ok).toBe(false);
    expect((await resolvesToPublicOnly("v6.example.com", lookup("::ffff:127.0.0.1"))).ok).toBe(false);
  });
  it("fails closed when resolution fails or returns nothing", async () => {
    expect((await resolvesToPublicOnly("nope.example.com", async () => { throw new Error("ENOTFOUND"); })).ok).toBe(false);
    expect((await resolvesToPublicOnly("empty.example.com", lookup())).ok).toBe(false);
  });
  it("checks literal IPs directly without a lookup", async () => {
    const never = async () => { throw new Error("should not be called"); };
    expect((await resolvesToPublicOnly("8.8.8.8", never)).ok).toBe(true);
    expect((await resolvesToPublicOnly("127.0.0.1", never)).ok).toBe(false);
  });
});
