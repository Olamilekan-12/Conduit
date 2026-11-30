import type { HttpMethod } from "@/lib/supabase/types";

export type Example = { id: string; label: string; hint: string; method: HttpMethod; path: string; body?: string };

export const EXAMPLES: Example[] = [
  { id: "ping", label: "Ping", hint: "Is my key valid?", method: "GET", path: "/ping" },
  { id: "balance", label: "Get balance", hint: "Needs balance:read", method: "GET", path: "/balance" },
  { id: "charges", label: "List charges", hint: "Needs charges:read", method: "GET", path: "/charges" },
  { id: "create-charge", label: "Create a charge", hint: "Needs charges:write", method: "POST", path: "/charges", body: '{\n  "amount": 2400,\n  "currency": "usd",\n  "description": "Order #1042"\n}' },
  { id: "invalid-charge", label: "Create a charge (invalid)", hint: "Returns 422 with the field", method: "POST", path: "/charges", body: '{\n  "amount": 10,\n  "currency": "usd"\n}' },
  { id: "customer", label: "Create a customer", hint: "Needs customers:write", method: "POST", path: "/customers", body: '{\n  "email": "ada@example.com",\n  "name": "Ada Lovelace"\n}' },
  { id: "payout-too-big", label: "Payout over balance", hint: "Returns 422 insufficient_funds", method: "POST", path: "/payouts", body: '{\n  "amount": 9000000,\n  "currency": "usd"\n}' },
  { id: "outage", label: "Simulate an outage", hint: "Forces a 503", method: "GET", path: "/balance?simulate=503" },
  { id: "slow", label: "Simulate a slow response", hint: "Waits 2 seconds", method: "GET", path: "/balance?delay=2000" },
];
