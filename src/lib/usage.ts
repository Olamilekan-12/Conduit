export const RANGES = [7, 14, 30] as const;
export type Range = (typeof RANGES)[number];

export type DayRow = { day: string; requests: number; errors: number; p50_ms: number; p95_ms: number };
export type Summary = { requests: number; errors: number; errorRate: number; p50: number; p95: number };

const DAY = 864e5;
export const utcDay = (d: Date) => d.toISOString().slice(0, 10);
const shift = (day: string, by: number) => utcDay(new Date(Date.parse(`${day}T00:00:00Z`) + by * DAY));

/** The last `range` days ending today (inclusive), and the `range` days before that. All UTC day strings. */
export function windows(range: Range, today = new Date()) {
  const end = utcDay(today);
  const curFrom = shift(end, -(range - 1));
  const prevTo = shift(curFrom, -1);
  return { current: { from: curFrom, to: end }, previous: { from: shift(prevTo, -(range - 1)), to: prevTo } };
}

/** Every day in [from, to], with zeros where the rollup has no row, so charts never silently skip a day. */
export function fillDays(rows: DayRow[], from: string, to: string): DayRow[] {
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const out: DayRow[] = [];
  for (let d = from; d <= to; d = shift(d, 1)) {
    out.push(byDay.get(d) ?? { day: d, requests: 0, errors: 0, p50_ms: 0, p95_ms: 0 });
  }
  return out;
}

/** Latency is a request-weighted mean of the daily percentiles: a busy day counts for more than a quiet one. */
export function summarise(rows: DayRow[]): Summary {
  const requests = rows.reduce((a, r) => a + r.requests, 0);
  const errors = rows.reduce((a, r) => a + r.errors, 0);
  const weighted = (k: "p50_ms" | "p95_ms") =>
    requests === 0 ? 0 : Math.round(rows.reduce((a, r) => a + r[k] * r.requests, 0) / requests);
  return { requests, errors, errorRate: requests === 0 ? 0 : errors / requests, p50: weighted("p50_ms"), p95: weighted("p95_ms") };
}

/** Fractional change, or null when there is no baseline to compare against. */
export function change(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return (current - previous) / previous;
}

export type Tone = "good" | "bad" | "neutral";

/** More traffic is good news; more errors or slower responses are bad. Tiny moves are noise. */
export function deltaTone(metric: "requests" | "errorRate" | "latency", pct: number | null): Tone {
  if (pct === null || Math.abs(pct) < 0.005) return "neutral";
  const up = pct > 0;
  if (metric === "requests") return up ? "good" : "bad";
  return up ? "bad" : "good";
}

export const parseRange = (v: string | string[] | undefined): Range => {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return (RANGES as readonly number[]).includes(n) ? (n as Range) : 14;
};
