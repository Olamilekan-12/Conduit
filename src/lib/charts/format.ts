import { formatMs, formatNumber, formatPercent } from "./math";

/** Chart components take a name, not a function, so server components can pass it across the boundary. */
export type ValueFormat = "number" | "ms" | "percent";

export function formatValue(kind: ValueFormat, n: number): string {
  if (kind === "ms") return formatMs(n);
  if (kind === "percent") return formatPercent(n);
  return formatNumber(n);
}
