import { formatNumber, formatPercent } from "@/lib/charts/math";
import { DataTable } from "./chart-parts";

export type RankedRow = { id: string; label: string; sub?: string; value: number; errors: number };

/** One hue for every bar: the keys are nominal, so bar length already says everything a ramp would. */
export function RankedBars({ rows, color, title, unit }: { rows: RankedRow[]; color: string; title: string; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((a, r) => a + r.value, 0);

  if (!rows.length) return <p className="py-8 text-center text-sm text-fg-subtle">No traffic in this period.</p>;

  return (
    <div>
      <ul className="grid gap-3.5">
        {rows.map((r) => (
          <li key={r.id} tabIndex={0} className="group relative rounded-control" aria-label={`${r.label}: ${formatNumber(r.value)} ${unit}, ${r.errors} server errors`}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate text-fg">
                {r.label}
                {r.sub && <span className="ml-2 font-mono text-xs text-fg-subtle">{r.sub}</span>}
              </span>
              <span className="shrink-0 font-medium tabular-nums">{formatNumber(r.value)}</span>
            </div>
            <div className="h-2.5 rounded-r-[4px] rounded-l-none" aria-hidden>
              <div className="h-full rounded-r-[4px] transition-opacity group-hover:opacity-80 group-focus-visible:opacity-80" style={{ width: `${Math.max((r.value / max) * 100, 1.5)}%`, background: color }} />
            </div>
            <span className="pointer-events-none absolute right-0 top-full z-10 mt-1 hidden whitespace-nowrap rounded-control border border-line-strong bg-surface px-2.5 py-1.5 text-[13px] shadow-[0_8px_24px_-6px_rgb(0_0_0/0.45)] group-hover:block group-focus-visible:block">
              <span className="font-medium tabular-nums">{formatPercent(r.value / total, 0)}</span> of traffic
              <span className="text-fg-subtle"> · </span>
              <span className="tabular-nums">{formatNumber(r.errors)}</span> server errors
            </span>
          </li>
        ))}
      </ul>
      <DataTable caption={title} columns={["Key", "Prefix", "Requests", "Server errors", "Share"]} rows={rows.map((r) => [r.label, r.sub ?? "", formatNumber(r.value), formatNumber(r.errors), formatPercent(r.value / total, 0)])} />
    </div>
  );
}
