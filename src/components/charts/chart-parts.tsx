import { cn } from "@/lib/utils";

export type TooltipRow = { color: string; label: string; value: string; sub?: string };

/** One readout for every series at the hovered X. Value leads, name follows, line keys not boxes. */
export function ChartTooltip({ x, width, title, rows }: { x: number; width: number; title: string; rows: TooltipRow[] }) {
  const flip = x > width / 2;
  return (
    <div
      className="pointer-events-none absolute top-2 z-10 min-w-36 rounded-control border border-line-strong bg-surface px-3 py-2 text-[13px] shadow-[0_8px_24px_-6px_rgb(0_0_0/0.45)]"
      style={{ left: x, transform: `translateX(${flip ? "calc(-100% - 12px)" : "12px"})` }}
    >
      <p className="mb-1.5 text-xs text-fg-subtle">{title}</p>
      <ul className="grid gap-1">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center gap-2">
            <span aria-hidden className="h-0.5 w-3.5 shrink-0 rounded-full" style={{ background: r.color }} />
            <span className="font-medium tabular-nums text-fg">{r.value}</span>
            <span className="text-fg-muted">{r.label}</span>
            {r.sub && <span className="ml-auto pl-2 text-xs text-fg-subtle">{r.sub}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ChartLegend({ items, className }: { items: { label: string; color: string; kind?: "line" | "rect" }[]; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-fg-muted", className)}>
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-2">
          <span aria-hidden className={cn("shrink-0 rounded-full", i.kind === "rect" ? "size-2.5 rounded-[3px]" : "h-0.5 w-4")} style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

/** Every value a tooltip shows is also here, so nothing depends on hovering. */
export function DataTable({ caption, columns, rows }: { caption: string; columns: string[]; rows: (string | number)[][] }) {
  return (
    <details className="group mt-3 text-[13px]">
      <summary className="inline-flex cursor-pointer select-none items-center gap-1.5 rounded text-fg-subtle hover:text-fg [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="transition-transform group-open:rotate-90">›</span>
        View as table
      </summary>
      <div className="mt-2 max-h-64 overflow-auto rounded-control border border-line">
        <table className="w-full text-left">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 bg-surface text-xs text-fg-subtle">
            <tr>
              {columns.map((c) => (
                <th key={c} scope="col" className="px-3 py-1.5 font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line tabular-nums">
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((cell, j) => (
                  <td key={j} className="px-3 py-1.5 text-fg-muted">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
