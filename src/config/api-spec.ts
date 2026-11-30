import { SAMPLE_IDS } from "@/lib/api/router";
import type { HttpMethod } from "@/lib/supabase/types";

export type Param = { name: string; type: string; required?: boolean; description: string };
/** A documented failure. `reproduce` is a real request the test suite sends to the router to prove the claim. */
export type ErrorDoc = { status: number; code: string; when: string; reproduce?: { path?: string; body?: string } };

export type Endpoint = {
  id: string;
  group: "Basics" | "Payments" | "Customers" | "Billing" | "Activity";
  method: HttpMethod;
  /** As displayed, with :id placeholders. */
  path: string;
  /** A concrete path the examples and "Try it" use. */
  samplePath: string;
  title: string;
  summary: string;
  scope: string | null;
  query?: Param[];
  body?: Param[];
  sampleBody?: Record<string, unknown>;
  errors: ErrorDoc[];
};

export const ENDPOINTS: Endpoint[] = [
  { id: "ping", group: "Basics", method: "GET", path: "/ping", samplePath: "/ping", title: "Check a key", summary: "Confirms the key is valid and tells you which environment it belongs to. The cheapest call there is, so it is the right one for health checks.", scope: null, errors: [{ status: 405, code: "method_not_allowed", when: "You use any method other than GET." }] },
  { id: "balance", group: "Basics", method: "GET", path: "/balance", samplePath: "/balance", title: "Retrieve your balance", summary: "The money available to pay out now, and the money still pending.", scope: "balance:read", errors: [{ status: 405, code: "method_not_allowed", when: "You use any method other than GET." }] },

  { id: "charges-list", group: "Payments", method: "GET", path: "/charges", samplePath: "/charges", title: "List charges", summary: "Your most recent charges, newest first.", scope: "charges:read", errors: [] },
  { id: "charges-get", group: "Payments", method: "GET", path: "/charges/:id", samplePath: `/charges/${SAMPLE_IDS.charge}`, title: "Retrieve a charge", summary: "Fetch a single charge by its id.", scope: "charges:read", errors: [{ status: 404, code: "not_found", when: "No charge has that id.", reproduce: { path: "/charges/ch_doesnotexist" } }] },
  {
    id: "charges-create", group: "Payments", method: "POST", path: "/charges", samplePath: "/charges", title: "Create a charge", summary: "Charges a customer. Amounts are integers in the smallest currency unit, so 2400 means $24.00.", scope: "charges:write",
    body: [
      { name: "amount", type: "integer", required: true, description: "Between 50 and 99,999,999, in minor units." },
      { name: "currency", type: "string", required: true, description: "One of usd, eur, gbp." },
      { name: "description", type: "string", description: "Up to 200 characters. Shown on receipts." },
    ],
    sampleBody: { amount: 2400, currency: "usd", description: "Order #1042" },
    errors: [
      { status: 400, code: "invalid_json", when: "The body is not valid JSON.", reproduce: { body: "{oops" } },
      { status: 422, code: "invalid_request", when: "amount is not an integer between 50 and 99,999,999.", reproduce: { body: '{"amount":10,"currency":"usd"}' } },
      { status: 422, code: "invalid_request", when: "currency is not usd, eur or gbp.", reproduce: { body: '{"amount":2400,"currency":"btc"}' } },
    ],
  },

  { id: "customers-list", group: "Customers", method: "GET", path: "/customers", samplePath: "/customers", title: "List customers", summary: "Your customers, most recent first.", scope: "customers:read", errors: [] },
  { id: "customers-get", group: "Customers", method: "GET", path: "/customers/:id", samplePath: `/customers/${SAMPLE_IDS.customer}`, title: "Retrieve a customer", summary: "Fetch a single customer by id.", scope: "customers:read", errors: [{ status: 404, code: "not_found", when: "No customer has that id.", reproduce: { path: "/customers/cus_doesnotexist" } }] },
  {
    id: "customers-create", group: "Customers", method: "POST", path: "/customers", samplePath: "/customers", title: "Create a customer", summary: "Adds a customer you can charge later.", scope: "customers:write",
    body: [
      { name: "email", type: "string", required: true, description: "A valid email address." },
      { name: "name", type: "string", description: "Up to 100 characters." },
    ],
    sampleBody: { email: "ada@example.com", name: "Ada Lovelace" },
    errors: [{ status: 422, code: "invalid_request", when: "email is missing or not a valid address.", reproduce: { body: '{"email":"nope"}' } }],
  },

  { id: "invoices-list", group: "Billing", method: "GET", path: "/invoices", samplePath: "/invoices", title: "List invoices", summary: "Invoices with their status: paid, open or void.", scope: "invoices:read", errors: [] },
  {
    id: "payouts-create", group: "Billing", method: "POST", path: "/payouts", samplePath: "/payouts", title: "Create a payout", summary: "Moves money from your available balance to your bank account.", scope: "payouts:write",
    body: [
      { name: "amount", type: "integer", required: true, description: "Between 50 and 99,999,999, and not more than your available balance." },
      { name: "currency", type: "string", required: true, description: "One of usd, eur, gbp." },
    ],
    sampleBody: { amount: 50000, currency: "usd" },
    errors: [
      { status: 422, code: "insufficient_funds", when: "The amount is larger than your available balance.", reproduce: { body: '{"amount":9000000,"currency":"usd"}' } },
      { status: 422, code: "invalid_request", when: "amount or currency is invalid.", reproduce: { body: '{"amount":1,"currency":"usd"}' } },
    ],
  },

  { id: "events-list", group: "Activity", method: "GET", path: "/events", samplePath: "/events?limit=3", title: "List events", summary: "The activity feed, newest first.", scope: "events:read", query: [{ name: "limit", type: "integer", description: "How many events to return, from 1 to 20. Defaults to 5." }], errors: [] },
];

export const GROUPS = ["Basics", "Payments", "Customers", "Billing", "Activity"] as const;

/** Errors every authenticated endpoint can return, documented once instead of on each endpoint. */
export const COMMON_ERRORS = [
  { status: 401, code: "missing_api_key", when: "There is no Authorization header, or it is not Bearer sk_..." },
  { status: 401, code: "invalid_api_key", when: "No such key exists. The message is deliberately the same for every unknown key." },
  { status: 401, code: "api_key_revoked", when: "The key was revoked." },
  { status: 401, code: "api_key_expired", when: "The key passed its expiry date." },
  { status: 403, code: "insufficient_scope", when: "The key lacks the scope the endpoint needs. The body names it in required_scope." },
  { status: 413, code: "payload_too_large", when: "The request body is over 100 KB." },
  { status: 429, code: "rate_limited", when: "More than 30 requests in the current minute for this key. Retry-After says when to try again." },
  { status: 503, code: "service_unavailable", when: "Rate limiting could not run. The request is refused rather than allowed through unchecked." },
] as const;
