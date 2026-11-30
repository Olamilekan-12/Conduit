export const EVENT_GROUPS = [
  { id: "charge", label: "Charges", events: [{ id: "charge.succeeded", hint: "A payment went through" }, { id: "charge.failed", hint: "A payment was declined or errored" }] },
  { id: "customer", label: "Customers", events: [{ id: "customer.created", hint: "A new customer profile" }] },
  { id: "invoice", label: "Invoices", events: [{ id: "invoice.paid", hint: "An invoice was settled" }, { id: "invoice.payment_failed", hint: "A payment attempt on an invoice failed" }] },
  { id: "payout", label: "Payouts", events: [{ id: "payout.paid", hint: "Money reached the destination" }, { id: "payout.failed", hint: "A payout could not be completed" }] },
  { id: "key", label: "API keys", events: [{ id: "key.rotated", hint: "A key was rotated or revoked" }] },
] as const;

export const ALL_EVENTS: string[] = EVENT_GROUPS.flatMap((g) => g.events.map((e) => e.id));
/** Always deliverable, so every endpoint can be tested whatever it subscribes to. */
export const TEST_EVENT = "conduit.test";
const VALID = new Set(ALL_EVENTS);
export const isEvent = (v: string) => VALID.has(v);
