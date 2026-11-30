"use client";

import { axisFormatter, columnPath, linear, niceTicks, shortDay } from "@/lib/charts/math";
import { formatValue, type ValueFormat } from "@/lib/charts/format";
import { ChartTooltip, DataTable } from "./chart-parts";
import { useScrub } from "./use-scrub";
import { useWidth } from "./use-width";

const M = { top: 22, right: 16, bottom: 26, left: 44 };
const MAX_BAR = 24;

export function ColumnChart({
  labels,
  values,
  seriesLabel,
  color,
  format,
  height = 232,
  title,
  className,
}: {
  labels: string[];
  values: number[];
  seriesLabel: string;
  color: string;
  format: ValueFormat;
  height?: number;
  title: string;
  className?: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const n = labels.length;
  const plotW = Math.max(width - M.left - M.right, 0);
  const plotH = height - M.top - M.bottom;
  const band = n ? plotW / n : 0;
  const barW = Math.min(MAX_BAR, Math.max(band - 2, 1)); // 2px surface gap between neighbours, never wider than 24px

  const max = Math.max(1, ...values);
  const ticks = niceTicks(max);
  const yTop = ticks[ticks.length - 1];
  const y = linear([0, yTop], [M.top + plotH, M.top]);
  const baseline = y(0);
  const cx = (i: number) => M.left + band * i + band / 2;
  const axis = axisFormatter(yTop);

  const scrub = useScrub(n, (px) => Math.floor((px - M.left) / (band || 1)));
  const active = scrub.index;
  const peak = values.indexOf(max);
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(plotW / 78))));

  return (
    <div className={className}>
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
                <text key={l} x={cx(i)} y={height - 6} textAnchor="middle" className="fill-fg-subtle text-[11px]">
                  {shortDay(l)}
                </text>
              ) : null,
            )}

            {values.map((v, i) => (
              <path
                key={labels[i]}
                d={columnPath(cx(i) - barW / 2, barW, y(v), baseline)}
                fill={color}
                opacity={active === null || active === i ? 1 : 0.45}
                className="transition-opacity duration-100"
              />
            ))}

            {/* Label the one point worth reading, not every bar. */}
            {values[peak] > 0 && (
              <text x={cx(peak)} y={y(values[peak]) - 7} textAnchor="middle" className="fill-fg text-xs font-medium tabular-nums" stroke="var(--surface)" strokeWidth="3" strokeLinejoin="round" paintOrder="stroke">
                {formatValue(format, values[peak])}
              </text>
            )}

            <rect x={M.left} y={M.top} width={plotW} height={plotH + 4} fill="transparent" {...scrub.pointer} />
          </svg>
        )}

        {active !== null && (
          <ChartTooltip x={cx(active)} width={width} title={shortDay(labels[active])} rows={[{ color, label: seriesLabel, value: formatValue(format, values[active]) }]} />
        )}
        <p className="sr-only" aria-live="polite">
          {active !== null ? `${shortDay(labels[active])}: ${seriesLabel} ${formatValue(format, values[active])}` : ""}
        </p>
      </div>

      <DataTable caption={title} columns={["Date", seriesLabel]} rows={labels.map((l, i) => [shortDay(l), formatValue(format, values[i])])} />
    </div>
  );
}
