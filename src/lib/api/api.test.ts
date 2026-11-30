import { clientIp, parseBearer, redactHeaders, truncate } from "./http";
import { hasScope, parseSimulation, requiredScope, route, simulatedError, type ApiKeyCtx, type ApiRequest } from "./router";

const ctx: ApiKeyCtx = { keyId: "k", workspaceId: "w", environment: "live" };
const req = (method: string, path: string, body = ""): ApiRequest => {
  const [p, q] = path.split("?");
  return { method, segments: p.split("/").filter(Boolean), query: new URLSearchParams(q ?? ""), body };
};
const r = (method: string, path: string, body = "", c = ctx) => route(req(method, path, body), c);
const err = (res: { body: unknown }) => (res.body as { error: { code: string; field?: string } }).error;

describe("scopes", () => {
  it("maps verbs to read or write and never lets write imply read", () => {
    expect(requiredScope("GET", "charges")).toBe("charges:read");
    expect(requiredScope("POST", "charges")).toBe("charges:write");
    expect(requiredScope("DELETE", "customers")).toBe("customers:write");
    expect(hasScope(["charges:write"], "charges:read")).toBe(false);
    expect(hasScope(["charges:read", "charges:write"], "charges:read")).toBe(true);
  });
});

describe("parseSimulation", () => {
  it("accepts 4xx and 5xx statuses and clamps delay to 3 seconds", () => {
    expect(parseSimulation(new URLSearchParams("simulate=503&delay=1200"))).toEqual({ status: 503, delayMs: 1200 });
    expect(parseSimulation(new URLSearchParams("delay=999999")).delayMs).toBe(3000);
  });
  it("ignores anything that could not be a real error status or delay", () => {
    for (const q of ["simulate=200", "simulate=99", "simulate=700", "simulate=abc", "simulate=5.5", "delay=-5", "delay=abc"]) {
      const s = parseSimulation(new URLSearchParams(q));
      expect(s.status).toBeNull();
      expect(s.delayMs).toBe(0);
    }
  });
  it("produces a 5xx body marked as simulated so nobody mistakes it for a real outage", () => {
    expect(err(simulatedError(503)).code).toBe("simulated_server_error");
    expect(simulatedError(503).status).toBe(503);
    expect(err(simulatedError(404)).code).toBe("simulated_client_error");
  });
});

describe("routing", () => {
  it("serves ping and balance, reporting the key's environment", () => {
    expect(r("GET", "/ping").status).toBe(200);
    expect((r("GET", "/balance", "", { ...ctx, environment: "test" }).body as { livemode: boolean }).livemode).toBe(false);
    expect((r("GET", "/balance").body as { livemode: boolean }).livemode).toBe(true);
  });
  it("lists and fetches resources, with stable ids", () => {
    const list = r("GET", "/charges").body as { data: { id: string }[] };
    expect(list.data).toHaveLength(5);
    expect(r("GET", `/charges/${list.data[2].id}`).status).toBe(200);
    expect(r("GET", "/charges/ch_nope").status).toBe(404);
    expect((r("GET", "/charges").body as { data: { id: string }[] }).data[0].id).toBe(list.data[0].id);
  });
  it("404s unknown resources and over-long paths, 405s wrong verbs", () => {
    expect(r("GET", "/widgets").status).toBe(404);
    expect(r("GET", "/charges/ch_1/extra").status).toBe(404);
    expect(r("DELETE", "/charges").status).toBe(405);
    expect(r("POST", "/balance").status).toBe(405);
    expect(r("GET", "/payouts").status).toBe(405);
  });
  it("limits events to between 1 and 20", () => {
    expect((r("GET", "/events?limit=3").body as { data: unknown[] }).data).toHaveLength(3);
    expect((r("GET", "/events?limit=500").body as { data: unknown[] }).data).toHaveLength(20);
    expect((r("GET", "/events?limit=0").body as { data: unknown[] }).data).toHaveLength(5);
  });
});

describe("POST /charges validation", () => {
  const ok = JSON.stringify({ amount: 2400, currency: "usd", description: "Order 1" });
  it("creates a charge with 201", () => {
    const res = r("POST", "/charges", ok);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ amount: 2400, currency: "usd", status: "succeeded", description: "Order 1" });
  });
  it.each([
    ["not json", "{oops", 400, "invalid_json"],
    ["an array body", "[1]", 400, "invalid_json"],
    ["missing amount", '{"currency":"usd"}', 422, "invalid_request"],
    ["float amount", '{"amount":10.5,"currency":"usd"}', 422, "invalid_request"],
    ["amount too small", '{"amount":10,"currency":"usd"}', 422, "invalid_request"],
    ["amount too large", '{"amount":100000000,"currency":"usd"}', 422, "invalid_request"],
    ["string amount", '{"amount":"2400","currency":"usd"}', 422, "invalid_request"],
    ["bad currency", '{"amount":2400,"currency":"btc"}', 422, "invalid_request"],
    ["huge description", JSON.stringify({ amount: 2400, currency: "usd", description: "x".repeat(201) }), 422, "invalid_request"],
  ])("rejects %s", (_n, body, status, code) => {
    const res = r("POST", "/charges", body);
    expect(res.status).toBe(status);
    expect(err(res).code).toBe(code);
  });
  it("names the offending field so a client can highlight it", () => {
    expect(err(r("POST", "/charges", '{"amount":1,"currency":"usd"}')).field).toBe("amount");
    expect(err(r("POST", "/charges", '{"amount":500,"currency":"xxx"}')).field).toBe("currency");
  });
});

describe("customers and payouts", () => {
  it("validates email", () => {
    expect(r("POST", "/customers", '{"email":"ada@example.com","name":"Ada"}').status).toBe(201);
    expect(err(r("POST", "/customers", '{"email":"nope"}')).field).toBe("email");
  });
  it("refuses a payout larger than the balance", () => {
    expect(r("POST", "/payouts", '{"amount":5000,"currency":"usd"}').status).toBe(201);
    expect(err(r("POST", "/payouts", '{"amount":9000000,"currency":"usd"}')).code).toBe("insufficient_funds");
  });
});

describe("http helpers", () => {
  it("redacts credentials but keeps ordinary headers", () => {
    const out = redactHeaders({ Authorization: "Bearer sk_live_secretsecretsecret", Cookie: "sb=1", "X-Api-Key": "k", "Content-Type": "application/json" });
    expect(out.authorization).toBe("[redacted]");
    expect(out.cookie).toBe("[redacted]");
    expect(out["x-api-key"]).toBe("[redacted]");
    expect(out["content-type"]).toBe("application/json");
    expect(JSON.stringify(out)).not.toContain("secretsecret");
  });
  it("redacts when given a Headers object too", () => {
    const h = new Headers({ authorization: "Bearer sk_test_aaaaaaaaaaaaaaaaaaaa", accept: "*/*" });
    expect(redactHeaders(h)).toEqual({ authorization: "[redacted]", accept: "*/*" });
  });
  it("truncates long bodies and says how much was cut", () => {
    expect(truncate("abc", 10)).toBe("abc");
    expect(truncate("x".repeat(20), 5)).toBe("xxxxx\n[truncated 15 characters]");
  });
  it("parses only well-formed bearer keys", () => {
    expect(parseBearer("Bearer sk_live_abcdefghijklmnop")).toBe("sk_live_abcdefghijklmnop");
    expect(parseBearer("bearer sk_test_abcdefghijklmnop-_")).toBe("sk_test_abcdefghijklmnop-_");
    for (const bad of [null, "", "Basic abc", "Bearer", "Bearer sk_prod_abcdefghijklmnop", "Bearer sk_live_short", "Bearer sk_live_abcdefghijklmnop extra"]) expect(parseBearer(bad)).toBeNull();
  });
  it("takes the first hop of x-forwarded-for", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }))).toBe("203.0.113.9");
    expect(clientIp(new Headers())).toBeNull();
  });
});
