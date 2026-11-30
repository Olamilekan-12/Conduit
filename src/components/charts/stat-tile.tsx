import { cn } from "@/lib/utils";
import type { Tone } from "@/lib/usage";

export type Delta = { pct: number | null; tone: Tone; vs: string };

function Spark({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return null;
  const W = 72;
  const H = 24;
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (W - 8) + 2, H - 4 - (v / max) * (H - 8)] as const);
  const last = pts[pts.length - 1];
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" className="shrink-0 overflow-visible">
      <path d={pts.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join("")} fill="none" stroke="var(--viz-context)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="4" fill="var(--surface)" />
      <circle cx={last[0]} cy={last[1]} r="3" fill={color} />
    </svg>
  );
}

const toneClass: Record<Tone, string> = { good: "text-ok", bad: "text-danger", neutral: "text-fg-muted" };

function DeltaLine({ delta }: { delta: Delta }) {
  const { pct, tone, vs } = delta;
  if (pct === null) return <p className="mt-1 text-[13px] text-fg-subtle">No data {vs}</p>;
  const up = pct > 0;
  const flat = Math.abs(pct) < 0.005;
  return (
    <p className="mt-1 flex items-center gap-1.5 text-[13px]">
      <span className={cn("inline-flex items-center gap-1 font-medium tabular-nums", toneClass[tone])}>
        {!flat && (
          <svg viewBox="0 0 10 10" className={cn("size-2.5", !up && "rotate-180")} aria-hidden="true">
            <path d="M5 1.5 9 8H1L5 1.5Z" fill="currentColor" />
          </svg>
        )}
        {flat ? "Flat" : `${up ? "+" : "−"}${Math.abs(pct * 100).toFixed(1)}%`}
        <span className="sr-only">{tone === "good" ? ", better" : tone === "bad" ? ", worse" : ""}</span>
      </span>
      <span className="text-fg-subtle">{vs}</span>
    </p>
  );
}

/** A number is the chart. The hero variant is the single figure a view leads with. */
export function StatTile({ label, value, unit, delta, spark, sparkColor = "var(--viz-requests)", hero, className }: { label: string; value: string; unit?: string; delta?: Delta; spark?: number[]; sparkColor?: string; hero?: boolean; className?: string }) {
  return (
    <div className={cn("min-w-0 rounded-panel border border-line bg-surface p-4 sm:p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] text-fg-muted">{label}</p>
        {spark && <Spark values={spark} color={sparkColor} />}
      </div>
      <p className={cn("mt-3 whitespace-nowrap font-medium tracking-[-0.03em]", hero ? "text-5xl leading-none" : "text-[28px] leading-none")}>
        {value}
        {unit && <span className="ml-1 text-base font-normal tracking-normal text-fg-subtle">{unit}</span>}
      </p>
      {delta && <DeltaLine delta={delta} />}
    </div>
  );
}
