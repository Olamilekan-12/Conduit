// @vitest-environment node
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { verifySignature } from "./sign";

vi.mock("server-only", () => ({}));
const { deliver } = await import("./deliver");

const SECRET = "whsec_integration";
let server: Server;
let base: string;
const seen: { headers: IncomingMessage["headers"]; body: string; path: string }[] = [];

beforeAll(async () => {
  server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      seen.push({ headers: req.headers, body, path: req.url ?? "" });
      if (req.url === "/ok") return res.writeHead(200).end("{}");
      if (req.url === "/created") return res.writeHead(201).end();
      if (req.url === "/fail") return res.writeHead(500).end("nope");
      if (req.url === "/redirect") return res.writeHead(302, { location: "http://169.254.169.254/latest/meta-data" }).end();
      if (req.url === "/slow") return void setTimeout(() => res.writeHead(200).end(), 6500);
      res.writeHead(404).end();
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));
beforeEach(() => (seen.length = 0));

const send = (path: string, body = '{"id":"evt_1","type":"charge.succeeded"}') => deliver({ url: base + path, secret: SECRET, deliveryId: "dlv_1", event: "charge.succeeded", body });

describe("deliver: the happy path", () => {
  it("POSTs the exact body with a signature the receiver can verify", async () => {
    const r = await send("/ok");
    expect(r).toMatchObject({ status_code: 200, error: null });
    expect(r.response_ms).toBeGreaterThanOrEqual(0);

    const got = seen[0];
    expect(got.body).toBe('{"id":"evt_1","type":"charge.succeeded"}');
    expect(got.headers["conduit-event"]).toBe("charge.succeeded");
    expect(got.headers["conduit-delivery"]).toBe("dlv_1");
    expect(got.headers["user-agent"]).toBe("Conduit-Webhooks/1.0");
    expect(verifySignature(SECRET, got.body, String(got.headers["conduit-signature"]))).toEqual({ ok: true });
  });
  it("does not verify with the wrong secret", async () => {
    await send("/ok");
    expect(verifySignature("whsec_other", seen[0].body, String(seen[0].headers["conduit-signature"]))).toMatchObject({ ok: false });
  });
  it("treats any 2xx as delivered", async () => {
    expect(await send("/created")).toMatchObject({ status_code: 201, error: null });
  });
});

describe("deliver: failure is recorded, never thrown", () => {
  it("reports a 5xx with the status and a plain message", async () => {
    expect(await send("/fail")).toMatchObject({ status_code: 500, error: "The endpoint returned 500." });
  });
  it("does NOT follow redirects, so a 302 cannot bounce a delivery to an internal address", async () => {
    const r = await send("/redirect");
    expect(r).toMatchObject({ status_code: 302 });
    expect(r.error).toMatch(/Redirects are not followed/);
    expect(seen.map((s) => s.path)).toEqual(["/redirect"]); // exactly one request was made
  });
  it("gives up after 5 seconds instead of hanging a server action", async () => {
    const started = Date.now();
    const r = await send("/slow");
    expect(r).toMatchObject({ status_code: null, error: "Timed out after 5s." });
    expect(Date.now() - started).toBeLessThan(6000);
  }, 10_000);
  it("reports a closed port as a connection error without leaking the address", async () => {
    // Port 1 is on fetch's blocked-ports list, so grab a genuinely free one and close it again.
    const probe = createServer();
    await new Promise<void>((r) => probe.listen(0, "127.0.0.1", r));
    const free = (probe.address() as AddressInfo).port;
    await new Promise<void>((r) => probe.close(() => r()));
    const r = await deliver({ url: `http://127.0.0.1:${free}/x`, secret: SECRET, deliveryId: "d", event: "e", body: "{}" });
    expect(r.status_code).toBeNull();
    expect(r.error).toBe("The connection was refused.");
  });
});

// These run with production rules (allowLocal: false). Development deliberately lets localhost through
// so the demo receiver works, which is exactly why the hostile cases must not run under that exception.
describe("deliver: refuses hostile targets before any request is made", () => {
  it.each([
    ["https://169.254.169.254/latest/meta-data", "cloud metadata"],
    ["https://10.0.0.5/hook", "private network"],
    ["https://metadata.google.internal/x", ".internal host"],
    ["http://insecure.example.com/hook", "plain http"],
    ["https://user:pw@example.com/hook", "embedded credentials"],
    ["https://127.1/hook", "shorthand loopback"],
    ["https://localhost:8443/hook", "localhost by name"],
    [`${base}/ok`, "a live local server, under production rules"],
  ])("%s (%s)", async (url) => {
    const r = await deliver({ url, secret: SECRET, deliveryId: "d", event: "e", body: "{}", allowLocal: false });
    expect(r.status_code).toBeNull();
    expect(r.response_ms).toBeNull(); // never even started a request
    expect(r.error).toBeTruthy();
    expect(seen).toHaveLength(0);
  });
});

describe("deliver: localhost is reachable only under the development exception", () => {
  it("is blocked when allowLocal is false and allowed when true", async () => {
    const blocked = await deliver({ url: `${base}/ok`, secret: SECRET, deliveryId: "d", event: "e", body: "{}", allowLocal: false });
    expect(blocked.response_ms).toBeNull();
    expect(seen).toHaveLength(0);
    const allowed = await deliver({ url: `${base}/ok`, secret: SECRET, deliveryId: "d", event: "e", body: "{}", allowLocal: true });
    expect(allowed.status_code).toBe(200);
  });
});
