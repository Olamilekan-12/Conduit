"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { PageHeader } from "@/components/shell/page-header";
import { ColumnChart } from "@/components/charts/column-chart";
import { LineChart } from "@/components/charts/line-chart";
import { RankedBars } from "@/components/charts/ranked-bars";
import { StatTile, type Delta } from "@/components/charts/stat-tile";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { formatCompact, formatNumber, formatPercent } from "@/lib/charts/math";
import type { KeyUsage } from "@/lib/usage-data";
import { change, deltaTone, fillDays, RANGES, summarise, type DayRow, type Range } from "@/lib/usage";

type Props = {
  range: Range;
  compare: boolean;
  windows: { current: { from: string; to: string }; previous: { from: string; to: string } };
  rows: DayRow[];
  keys: KeyUsage[];
};

function Card({ title, subtitle, children, className }: { title: string; subtitle?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-panel border border-line bg-surface p-4 sm:p-5 ${className ?? ""}`}>
      <h2 className="text-[15px] font-medium">{title}</h2>
      {subtitle && <p className="mt-0.5 text-[13px] text-fg-subtle">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function UsageView({ range, compare, windows, rows, keys }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  // No useMemo: React Compiler memoizes this for us.
  const cur = fillDays(rows, windows.current.from, windows.current.to);
  const prev = fillDays(rows, windows.previous.from, windows.previous.to);
  const d = { cur, prev, sCur: summarise(cur), sPrev: summarise(prev) };

  function update(patch: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  const vs = `vs prior ${range}d`;
  const delta = (metric: "requests" | "errorRate" | "latency", cur: number, prev: number): Delta => {
    const pct = change(cur, prev);
    return { pct, tone: deltaTone(metric, pct), vs };
  };
  const labels = d.cur.map((r) => r.day);
  const emptyPeriod = d.sCur.requests === 0;

  return (
    <>
      <PageHeader title="Usage" description="Request volume, errors and latency, compared with the period before." />

      {/* One filter row above everything it scopes. Defaults live in the URL so a view is shareable. */}
      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Segmented
          label="Date range"
          value={String(range)}
          onChange={(v) => update({ range: v === "14" ? null : v })}
          options={RANGES.map((r) => ({ value: String(r), label: `${r} days` }))}
        />
        <Switch checked={compare} onChange={(v) => update({ compare: v ? "1" : null })} label="Compare to previous period" />
        {pending && <span className="text-[13px] text-fg-subtle" role="status">Updating…</span>}
      </div>

      {/* While a new slice loads the old frame stays put, dimmed, so nothing jumps. */}
      <div aria-busy={pending} className={`grid grid-cols-[minmax(0,1fr)] gap-4 transition-opacity duration-200 ${pending ? "opacity-60" : ""}`}>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
          <StatTile hero label={`Requests, last ${range} days`} value={formatCompact(d.sCur.requests)} delta={delta("requests", d.sCur.requests, d.sPrev.requests)} spark={d.cur.map((r) => r.requests)} sparkColor="var(--viz-requests)" className="col-span-2 sm:col-span-3 lg:col-span-1" />
          <StatTile label="Error rate" value={formatPercent(d.sCur.errorRate, 2)} delta={delta("errorRate", d.sCur.errorRate, d.sPrev.errorRate)} spark={d.cur.map((r) => (r.requests ? r.errors / r.requests : 0))} sparkColor="var(--danger)" />
          <StatTile label="p50 latency" value={formatNumber(d.sCur.p50)} unit="ms" delta={delta("latency", d.sCur.p50, d.sPrev.p50)} spark={d.cur.map((r) => r.p50_ms)} sparkColor="var(--viz-latency)" />
          <StatTile label="p95 latency" value={formatNumber(d.sCur.p95)} unit="ms" delta={delta("latency", d.sCur.p95, d.sPrev.p95)} spark={d.cur.map((r) => r.p95_ms)} sparkColor="var(--viz-latency)" className="col-span-2 sm:col-span-1" />
        </div>

        {emptyPeriod ? (
          <Card title="Requests">
            <p className="py-10 text-center text-sm text-fg-muted">No requests in this period. Send a request with one of your keys and it will appear here.</p>
          </Card>
        ) : (
          <>
            <Card title="Requests per day" subtitle={compare ? `Last ${range} days against the ${range} before` : `Last ${range} days`}>
              <LineChart
                title={`Requests per day, last ${range} days${compare ? " compared with the previous period" : ""}`}
                labels={labels}
                format="number"
                series={[
                  { id: "cur", label: "This period", color: "var(--viz-requests)", values: d.cur.map((r) => r.requests), area: true },
                  ...(compare ? [{ id: "prev", label: "Previous period", color: "var(--viz-context)", values: d.prev.map((r) => r.requests), dates: d.prev.map((r) => r.day) }] : []),
                ]}
              />
            </Card>

            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
              <Card title="Server errors per day" subtitle="Responses with a 5xx status">
                <ColumnChart title={`Server errors per day, last ${range} days`} labels={labels} values={d.cur.map((r) => r.errors)} seriesLabel="Server errors" color="var(--danger)" format="number" />
              </Card>
              <Card title="Latency" subtitle="p95 is the figure to watch; median is context">
                <LineChart
                  title={`Median and p95 latency per day, last ${range} days`}
                  labels={labels}
                  format="ms"
                  series={[
                    { id: "p95", label: "p95", color: "var(--viz-latency)", values: d.cur.map((r) => r.p95_ms) },
                    { id: "p50", label: "Median", color: "var(--viz-context)", values: d.cur.map((r) => r.p50_ms) },
                  ]}
                />
              </Card>
            </div>

            <Card title="Traffic by key" subtitle={`Requests in the last ${range} days, busiest first`}>
              <RankedBars
                title={`Requests by API key, last ${range} days`}
                unit="requests"
                color="var(--viz-requests)"
                rows={keys.map((k) => ({ id: k.key_id ?? "deleted", label: k.name, sub: k.prefix, value: Number(k.requests), errors: Number(k.errors) }))}
              />
            </Card>
          </>
        )}
      </div>
    </>
  );
}
