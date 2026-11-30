export const RESOURCES = [
  { id: "balance", label: "Balance", hint: "Available and pending funds" },
  { id: "charges", label: "Charges", hint: "Create and capture payments" },
  { id: "customers", label: "Customers", hint: "Profiles and saved methods" },
  { id: "invoices", label: "Invoices", hint: "Billing documents" },
  { id: "events", label: "Events", hint: "The activity feed" },
  { id: "payouts", label: "Payouts", hint: "Moving money out" },
  { id: "webhooks", label: "Webhooks", hint: "Endpoints and deliveries" },
] as const;

export type ScopeLevel = "read" | "write";
export const scopeId = (resource: string, level: ScopeLevel) => `${resource}:${level}`;

export const ALL_SCOPES: string[] = RESOURCES.flatMap((r) => [scopeId(r.id, "read"), scopeId(r.id, "write")]);
export const READ_SCOPES = RESOURCES.map((r) => scopeId(r.id, "read"));
const VALID = new Set(ALL_SCOPES);
export const isScope = (v: string) => VALID.has(v);
