/**
 * The Conduit demo API, as pure functions: no database, no network, no clock except where passed in.
 * The route handler does the I/O (auth, rate limit, logging) and calls `route()` for the business logic.
 */
export type ApiKeyCtx = { keyId: string; workspaceId: string; environment: "live" | "test" };
export type ApiRequest = { method: string; segments: string[]; query: URLSearchParams; body: string };
export type ApiResponse = { status: number; body: unknown };

export const RESOURCES = ["balance", "charges", "customers", "invoices", "events", "payouts"] as const;
export type Resource = (typeof RESOURCES)[number];

const CURRENCIES = ["usd", "eur", "gbp"] as const;
const MAX_AMOUNT = 99_999_999;

export const error = (status: number, code: string, message: string, extra: Record<string, unknown> = {}): ApiResponse => ({ status, body: { error: { code, message, ...extra } } });

/** Reads need `<resource>:read`; anything that changes state needs `<resource>:write`. Write does not imply read. */
export function requiredScope(method: string, resource: string): string {
  return `${resource}:${method === "GET" || method === "HEAD" ? "read" : "write"}`;
}
export const hasScope = (scopes: string[], required: string) => scopes.includes(required);

/** `?simulate=503&delay=1200` lets people rehearse failure handling. Both are clamped, never trusted. */
export function parseSimulation(query: URLSearchParams): { status: number | null; delayMs: number } {
  const s = Number(query.get("simulate"));
  const d = Number(query.get("delay"));
  return {
    status: Number.isInteger(s) && s >= 400 && s <= 599 ? s : null,
    delayMs: Number.isFinite(d) ? Math.min(Math.max(Math.floor(d), 0), 3000) : 0,
  };
}

const SIMULATED_MESSAGES: Record<number, string> = { 400: "Simulated bad request.", 401: "Simulated authentication failure.", 403: "Simulated permission failure.", 404: "Simulated missing resource.", 429: "Simulated rate limit.", 500: "Simulated internal error.", 502: "Simulated bad gateway.", 503: "Simulated outage." };
export const simulatedError = (status: number) => error(status, status >= 500 ? "simulated_server_error" : "simulated_client_error", SIMULATED_MESSAGES[status] ?? "Simulated error.");

/** Stable fake ids: the same input gives the same output, so docs and tests do not drift. */
function hash(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(16).padStart(8, "0");
}
const NOW = () => Math.floor(Date.now() / 1000);

const customer = (n: number, live: boolean) => ({ id: `cus_${hash(`c${n}`)}`, object: "customer", email: ["ada@example.com", "grace@example.com", "linus@example.com", "margaret@example.com", "dennis@example.com"][n % 5], name: ["Ada Lovelace", "Grace Hopper", "Linus Torvalds", "Margaret Hamilton", "Dennis Ritchie"][n % 5], created: NOW() - 86400 * (n + 1) * 9, livemode: live });
const charge = (n: number, live: boolean) => ({ id: `ch_${hash(`ch${n}`)}`, object: "charge", amount: [2400, 12900, 500, 76000, 3150][n % 5], currency: CURRENCIES[n % 3], status: n % 7 === 3 ? "failed" : "succeeded", customer: `cus_${hash(`c${n}`)}`, created: NOW() - 3600 * (n + 1) * 5, livemode: live });
const invoice = (n: number, live: boolean) => ({ id: `in_${hash(`in${n}`)}`, object: "invoice", total: [4900, 14900, 29900][n % 3], currency: "usd", status: ["paid", "open", "paid", "void"][n % 4], created: NOW() - 86400 * (n + 1) * 4, livemode: live });
const event = (n: number, live: boolean) => ({ id: `evt_${hash(`ev${n}`)}`, object: "event", type: ["charge.succeeded", "invoice.paid", "customer.created", "payout.paid"][n % 4], created: NOW() - 1800 * (n + 1), livemode: live });
const list = <T,>(data: T[]) => ({ object: "list", data, has_more: false });

/** Real ids from the stable seed data, so documentation can quote requests that actually resolve. */
export const SAMPLE_IDS = { charge: charge(0, false).id, customer: customer(0, false).id } as const;

function parseJson(body: string): { ok: true; value: Record<string, unknown> } | { ok: false } {
  if (!body.trim()) return { ok: true, value: {} };
  try {
    const v = JSON.parse(body);
    return v && typeof v === "object" && !Array.isArray(v) ? { ok: true, value: v as Record<string, unknown> } : { ok: false };
  } catch {
    return { ok: false };
  }
}

const isAmount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 50 && (v as number) <= MAX_AMOUNT;
const isCurrency = (v: unknown): v is (typeof CURRENCIES)[number] => typeof v === "string" && (CURRENCIES as readonly string[]).includes(v);
const rand = (n = 8) => Array.from({ length: n }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("");

export function route(req: ApiRequest, ctx: ApiKeyCtx): ApiResponse {
  const live = ctx.environment === "live";
  const [resource, id, ...rest] = req.segments;
  const method = req.method;

  if (resource === "ping" && !id) return method === "GET" ? { status: 200, body: { ok: true, livemode: live, workspace: ctx.workspaceId } } : error(405, "method_not_allowed", "Use GET for /v1/ping.");
  if (!(RESOURCES as readonly string[]).includes(resource ?? "")) return error(404, "not_found", `Unknown resource "${resource ?? ""}". Try /v1/balance or /v1/charges.`);
  if (rest.length) return error(404, "not_found", "No such route.");

  switch (resource as Resource) {
    case "balance":
      return method === "GET" ? { status: 200, body: { object: "balance", available: [{ amount: 1_284_000, currency: "usd" }], pending: [{ amount: 42_500, currency: "usd" }], livemode: live } } : error(405, "method_not_allowed", "Use GET for /v1/balance.");

    case "charges": {
      if (method === "GET") {
        if (id) {
          const n = [0, 1, 2, 3, 4].find((i) => charge(i, live).id === id);
          return n === undefined ? error(404, "not_found", `No charge with id "${id}".`) : { status: 200, body: charge(n, live) };
        }
        return { status: 200, body: list([0, 1, 2, 3, 4].map((n) => charge(n, live))) };
      }
      if (method === "POST" && !id) {
        const parsed = parseJson(req.body);
        if (!parsed.ok) return error(400, "invalid_json", "The request body is not valid JSON.");
        const { amount, currency, description } = parsed.value;
        if (!isAmount(amount)) return error(422, "invalid_request", "amount must be an integer between 50 and 99999999 (minor units).", { field: "amount" });
        if (!isCurrency(currency)) return error(422, "invalid_request", `currency must be one of ${CURRENCIES.join(", ")}.`, { field: "currency" });
        if (description !== undefined && (typeof description !== "string" || description.length > 200)) return error(422, "invalid_request", "description must be a string of at most 200 characters.", { field: "description" });
        return { status: 201, body: { id: `ch_${rand()}`, object: "charge", amount, currency, description: description ?? null, status: "succeeded", created: NOW(), livemode: live } };
      }
      return error(405, "method_not_allowed", "Use GET or POST for /v1/charges.");
    }

    case "customers": {
      if (method === "GET") {
        if (id) {
          const n = [0, 1, 2, 3, 4].find((i) => customer(i, live).id === id);
          return n === undefined ? error(404, "not_found", `No customer with id "${id}".`) : { status: 200, body: customer(n, live) };
        }
        return { status: 200, body: list([0, 1, 2, 3, 4].map((n) => customer(n, live))) };
      }
      if (method === "POST" && !id) {
        const parsed = parseJson(req.body);
        if (!parsed.ok) return error(400, "invalid_json", "The request body is not valid JSON.");
        const { email, name } = parsed.value;
        if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error(422, "invalid_request", "email must be a valid email address.", { field: "email" });
        if (name !== undefined && (typeof name !== "string" || name.length > 100)) return error(422, "invalid_request", "name must be a string of at most 100 characters.", { field: "name" });
        return { status: 201, body: { id: `cus_${rand()}`, object: "customer", email, name: name ?? null, created: NOW(), livemode: live } };
      }
      return error(405, "method_not_allowed", "Use GET or POST for /v1/customers.");
    }

    case "invoices":
      return method === "GET" && !id ? { status: 200, body: list([0, 1, 2, 3].map((n) => invoice(n, live))) } : error(method === "GET" ? 404 : 405, method === "GET" ? "not_found" : "method_not_allowed", method === "GET" ? "No such route." : "Use GET for /v1/invoices.");

    case "events": {
      const limit = Math.min(Math.max(Number(req.query.get("limit")) || 5, 1), 20);
      return method === "GET" && !id ? { status: 200, body: list(Array.from({ length: limit }, (_, n) => event(n, live))) } : error(method === "GET" ? 404 : 405, method === "GET" ? "not_found" : "method_not_allowed", method === "GET" ? "No such route." : "Use GET for /v1/events.");
    }

    case "payouts": {
      if (method !== "POST" || id) return error(405, "method_not_allowed", "Use POST for /v1/payouts.");
      const parsed = parseJson(req.body);
      if (!parsed.ok) return error(400, "invalid_json", "The request body is not valid JSON.");
      const { amount, currency } = parsed.value;
      if (!isAmount(amount)) return error(422, "invalid_request", "amount must be an integer between 50 and 99999999 (minor units).", { field: "amount" });
      if (!isCurrency(currency)) return error(422, "invalid_request", `currency must be one of ${CURRENCIES.join(", ")}.`, { field: "currency" });
      if (amount > 1_284_000) return error(422, "insufficient_funds", "The payout is larger than your available balance.", { available: 1_284_000 });
      return { status: 201, body: { id: `po_${rand()}`, object: "payout", amount, currency, status: "pending", arrival_date: NOW() + 86400 * 2, livemode: live } };
    }
  }
}
