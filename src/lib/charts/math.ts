/** Clean axis ticks from 0: 1, 2, 2.5, 5 times a power of ten. Always includes a tick at or above `max`. */
export function niceTicks(max: number, count = 4): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * pow >= raw) ?? 10) * pow;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 1000; v += step) ticks.push(Number(v.toFixed(10)));
  return ticks;
}

export const formatNumber = (n: number) => Math.round(n).toLocaleString("en-US");

export function formatCompact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1e6) return `${trim(n / 1e6)}M`;
  if (abs >= 1e3) return `${trim(n / 1e3)}K`;
  return String(Math.round(n));
}
const trim = (n: number) => String(Number(n.toFixed(1)));

/** Axis labels: full numbers under 10,000, compact once the axis reaches it. One style per axis. */
export const axisFormatter = (axisMax: number) => (n: number) => (axisMax >= 1e4 ? formatCompact(n) : formatNumber(n));

export const formatPercent = (fraction: number, digits = 1) => `${(fraction * 100).toFixed(digits)}%`;
export const formatMs = (n: number) => `${formatNumber(n)} ms`;

export function linear(domain: [number, number], range: [number, number]) {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const k = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0);
  return (v: number) => r0 + (v - d0) * k;
}

/** SVG path through the points. A null value breaks the line, so a gap in data is a gap on screen. */
export function linePath(xs: number[], ys: (number | null)[]): string {
  let d = "";
  let pen = false;
  ys.forEach((y, i) => {
    if (y === null) {
      pen = false;
      return;
    }
    d += `${pen ? "L" : "M"}${xs[i].toFixed(1)} ${y.toFixed(1)}`;
    pen = true;
  });
  return d;
}

export function areaPath(xs: number[], ys: number[], baseline: number): string {
  if (!xs.length) return "";
  const top = xs.map((x, i) => `${i ? "L" : "M"}${x.toFixed(1)} ${ys[i].toFixed(1)}`).join("");
  return `${top}L${xs[xs.length - 1].toFixed(1)} ${baseline}L${xs[0].toFixed(1)} ${baseline}Z`;
}

/** Column with a 4px rounded top and a square base, anchored to the baseline. */
export function columnPath(x: number, width: number, top: number, baseline: number, radius = 4): string {
  const h = Math.max(baseline - top, 0);
  const r = Math.min(radius, width / 2, h);
  if (h === 0) return "";
  return `M${x} ${baseline}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + width - r}Q${x + width} ${top} ${x + width} ${top + r}V${baseline}Z`;
}

/** Index of the nearest of `n` evenly spaced points for a pointer at `x` inside [left, left + width]. */
export function nearestIndex(x: number, left: number, width: number, n: number): number {
  if (n <= 1) return 0;
  const t = (x - left) / width;
  return Math.min(n - 1, Math.max(0, Math.round(t * (n - 1))));
}

export const shortDay = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" });
