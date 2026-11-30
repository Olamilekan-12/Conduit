export type DeliveryState = "delivered" | "failed";
export const deliveryState = (d: { status_code: number | null }): DeliveryState => (d.status_code !== null && d.status_code >= 200 && d.status_code < 300 ? "delivered" : "failed");

export type Health = { total: number; delivered: number; rate: number | null; tone: "none" | "ok" | "warn" | "danger"; lastState: DeliveryState | null };

/** Health of one endpoint from its most recent deliveries (newest first). Under 90% warns, under 50% is danger. */
export function endpointHealth(recent: { status_code: number | null }[], window = 20): Health {
  const sample = recent.slice(0, window);
  if (!sample.length) return { total: 0, delivered: 0, rate: null, tone: "none", lastState: null };
  const delivered = sample.filter((d) => deliveryState(d) === "delivered").length;
  const rate = delivered / sample.length;
  return { total: sample.length, delivered, rate, tone: rate >= 0.9 ? "ok" : rate >= 0.5 ? "warn" : "danger", lastState: deliveryState(sample[0]) };
}

/** Group a flat newest-first delivery list by endpoint, preserving order. */
export function groupByEndpoint<T extends { endpoint_id: string }>(rows: T[]): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const r of rows) (m.get(r.endpoint_id) ?? m.set(r.endpoint_id, []).get(r.endpoint_id)!).push(r);
  return m;
}

export const maskedSecret = (last4: string) => `whsec_••••••••${last4}`;
