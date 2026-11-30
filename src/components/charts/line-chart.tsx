"use client";

import { useId } from "react";
import { areaPath, axisFormatter, linePath, linear, nearestIndex, niceTicks, shortDay } from "@/lib/charts/math";
import { formatValue, type ValueFormat } from "@/lib/charts/format";
import { ChartLegend, ChartTooltip, DataTable } from "./chart-parts";
import { useScrub } from "./use-scrub";
import { useWidth } from "./use-width";

export type LineSeries = {
  id: string;
  label: string;
  color: string;
  values: (number | null)[];
  /** Real dates for this series, for the tooltip when it is shifted onto another period's axis. */
  dates?: string[];
  area?: boolean;
};

const M = { top: 14, right: 16, bottom: 26, left: 44 };

export function LineChart({
  labels,
  series,
  format,
  height = 232,
  title,
  className,
}: {
  labels: string[];
  series: LineSeries[];
  format: ValueFormat;
  height?: number;
  title: string;
  className?: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const uid = useId();
  const n = labels.length;
  const plotW = Math.max(width - M.left - M.right, 0);
  const plotH = height - M.top - M.bottom;

  const max = Math.max(1, ...series.flatMap((s) => s.values.filter((v): v is number => v !== null)));
  const ticks = niceTicks(max);
  const yTop = ticks[ticks.length - 1];
  const y = linear([0, yTop], [M.top + plotH, M.top]);
  const x = (i: number) => M.left + (n === 1 ? plotW / 2 : (i * plotW) / (n - 1));
  const xs = labels.map((_, i) => x(i));
  const axis = axisFormatter(yTop);

  const scrub = useScrub(n, (px) => nearestIndex(px, M.left, plotW, n));
  const active = scrub.index;

  const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(plotW / 78))));

  return (
    <div className={className}>
      {series.length > 1 && <ChartLegend className="mb-3" items={series.map((s) => ({ label: s.label, color: s.color }))} />}

      <div
        ref={ref}
        tabIndex={0}
        role="group"
        aria-label={`${title}. Use left and right arrow keys to read each day.`}
        className="relative rounded-control"
        style={{ height }}
        {...scrub.keyboard}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden="true" className="block overflow-visible">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth="1" />
                <text x={M.left - 8} y={y(t)} textAnchor="end" dominantBaseline="middle" className="fill-fg-subtle text-[11px] tabular-nums">
                  {axis(t)}
                </text>
              </g>
            ))}
            {labels.map((l, i) =>
              i % labelEvery === 0 ? (
                <text key={l} x={xs[i]} y={height - 6} textAnchor={i === 0 ? "start" : "middle"} className="fill-fg-subtle text-[11px]">
                  {shortDay(l)}
                </text>
              ) : null,
            )}

            {series.map((s, si) => {
              const ys = s.values.map((v) => (v === null ? null : y(v)));
              const last = s.values.length - 1;
              const lastVal = s.values[last];
              return (
                <g key={s.id}>
                  {s.area && (
                    <>
                      <defs>
                        <clipPath id={`${uid}-${s.id}`}>
                          <rect x={M.left} y={M.top} width={plotW} height={plotH} />
                        </clipPath>
                      </defs>
                      <path d={areaPath(xs, ys.map((v) => v ?? y(0)), y(0))} fill={s.color} fillOpacity="0.1" clipPath={`url(#${uid}-${s.id})`} />
                    </>
                  )}
                  <path d={linePath(xs, ys)} fill="none" stroke={s.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  {lastVal !== null && lastVal !== undefined && (
                    <>
                      <circle cx={xs[last]} cy={y(lastVal)} r="5" fill="var(--surface)" />
                      <circle cx={xs[last]} cy={y(lastVal)} r="4" fill={s.color} />
                      {si === 0 && (
                        <text x={xs[last] - 10} y={y(lastVal) - 10} textAnchor="end" className="fill-fg text-xs font-medium tabular-nums" stroke="var(--surface)" strokeWidth="3" strokeLinejoin="round" paintOrder="stroke">
                          {formatValue(format, lastVal)}
                        </text>
                      )}
                    </>
                  )}
                </g>
              );
            })}

            {active !== null && (
              <g>
                <line x1={xs[active]} x2={xs[active]} y1={M.top} y2={M.top + plotH} stroke="var(--fg-subtle)" strokeWidth="1" />
                {series.map((s) => {
                  const v = s.values[active];
                  if (v === null || v === undefined) return null;
                  return (
                    <g key={s.id}>
                      <circle cx={xs[active]} cy={y(v)} r="6" fill="var(--surface)" />
                      <circle cx={xs[active]} cy={y(v)} r="4" fill={s.color} />
                    </g>
                  );
                })}
              </g>
            )}

            <rect x={M.left} y={M.top} width={plotW} height={plotH} fill="transparent" {...scrub.pointer} />
          </svg>
        )}

        {active !== null && (
          <ChartTooltip
            x={xs[active]}
            width={width}
            title={shortDay(labels[active])}
            rows={series.flatMap((s) => {
              const v = s.values[active];
              if (v === null || v === undefined) return [];
              return [{ color: s.color, label: s.label, value: formatValue(format, v), sub: s.dates ? shortDay(s.dates[active]) : undefined }];
            })}
          />
        )}
        <p className="sr-only" aria-live="polite">
          {active !== null ? `${shortDay(labels[active])}: ${series.map((s) => `${s.label} ${s.values[active] == null ? "no data" : formatValue(format, s.values[active] as number)}`).join(", ")}` : ""}
        </p>
      </div>

      <DataTable
        caption={title}
        columns={["Date", ...series.map((s) => s.label)]}
        rows={labels.map((l, i) => [shortDay(l), ...series.map((s) => (s.values[i] == null ? "-" : formatValue(format, s.values[i] as number)))])}
      />
    </div>
  );
}
