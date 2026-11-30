import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LineChart } from "@/components/charts/line-chart";
import { StatTile } from "@/components/charts/stat-tile";
import { PageHeader } from "@/components/shell/page-header";
import { formatCompact, formatNumber, formatPercent } from "@/lib/charts/math";
import { change, deltaTone, fillDays, summarise } from "@/lib/usage";
import { getUsage } from "@/lib/usage-data";
import { getWorkspaceContext } from "@/lib/workspace";

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage() {
  const ctx = await getWorkspaceContext();
  if (!ctx?.active) redirect("/sign-in");

  const { windows, rows } = await getUsage(ctx.active.id, 7);
  const cur = fillDays(rows, windows.current.from, windows.current.to);
  const prev = fillDays(rows, windows.previous.from, windows.previous.to);
  const s = summarise(cur);
  const p = summarise(prev);
  const vs = "vs prior 7d";
  const d = (m: "requests" | "errorRate" | "latency", a: number, b: number) => {
    const pct = change(a, b);
    return { pct, tone: deltaTone(m, pct), vs };
  };

  return (
    <>
      <PageHeader title="Overview" description={`How ${ctx.active.name} is doing this week.`} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <StatTile hero label="Requests, last 7 days" value={formatCompact(s.requests)} delta={d("requests", s.requests, p.requests)} spark={cur.map((r) => r.requests)} className="col-span-2 sm:col-span-1" />
          <StatTile label="Error rate" value={formatPercent(s.errorRate, 2)} delta={d("errorRate", s.errorRate, p.errorRate)} spark={cur.map((r) => (r.requests ? r.errors / r.requests : 0))} sparkColor="var(--danger)" />
          <StatTile label="p95 latency" value={formatNumber(s.p95)} unit="ms" delta={d("latency", s.p95, p.p95)} spark={cur.map((r) => r.p95_ms)} sparkColor="var(--viz-latency)" />
        </div>
        <section className="min-w-0 rounded-panel border border-line bg-surface p-4 sm:p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[15px] font-medium">Requests per day</h2>
            <Link href="/usage" className="text-[13px] text-fg-muted underline decoration-line-strong underline-offset-4 hover:text-fg hover:decoration-fg">
              Full usage report
            </Link>
          </div>
          <div className="mt-4">
            <LineChart title="Requests per day, last 7 days" labels={cur.map((r) => r.day)} format="number" series={[{ id: "cur", label: "Requests", color: "var(--viz-requests)", values: cur.map((r) => r.requests), area: true }]} />
          </div>
        </section>
      </div>
    </>
  );
}
