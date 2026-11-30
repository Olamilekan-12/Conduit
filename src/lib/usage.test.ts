import { axisFormatter, areaPath, columnPath, formatCompact, linePath, nearestIndex, niceTicks, linear } from "./charts/math";
import { change, deltaTone, fillDays, parseRange, summarise, windows, type DayRow } from "./usage";

const row = (day: string, requests: number, errors = 0, p50 = 50, p95 = 200): DayRow => ({ day, requests, errors, p50_ms: p50, p95_ms: p95 });

describe("windows", () => {
  it("builds a current period ending today and an adjacent previous period of equal length", () => {
    const w = windows(7, new Date("2026-11-30T15:00:00Z"));
    expect(w.current).toEqual({ from: "2026-11-24", to: "2026-11-30" });
    expect(w.previous).toEqual({ from: "2026-11-17", to: "2026-11-23" });
  });
  it("handles month and year boundaries", () => {
    const w = windows(14, new Date("2026-01-05T00:00:00Z"));
    expect(w.current.from).toBe("2025-12-23");
    expect(w.previous).toEqual({ from: "2025-12-09", to: "2025-12-22" });
  });
});

describe("fillDays", () => {
  it("inserts zero rows for missing days and keeps existing ones", () => {
    const out = fillDays([row("2026-11-01", 10), row("2026-11-03", 30)], "2026-11-01", "2026-11-04");
    expect(out.map((r) => [r.day, r.requests])).toEqual([["2026-11-01", 10], ["2026-11-02", 0], ["2026-11-03", 30], ["2026-11-04", 0]]);
  });
});

describe("summarise", () => {
  it("sums volume and derives the error rate", () => {
    const s = summarise([row("a", 900, 9), row("b", 100, 1)]);
    expect(s).toMatchObject({ requests: 1000, errors: 10, errorRate: 0.01 });
  });
  it("weights latency by traffic so a quiet outlier day does not dominate", () => {
    const s = summarise([row("a", 1000, 0, 40, 100), row("b", 10, 0, 400, 2000)]);
    expect(s.p50).toBe(44);
    expect(s.p95).toBe(119);
  });
  it("is all zeros for no data instead of NaN", () => {
    expect(summarise([])).toEqual({ requests: 0, errors: 0, errorRate: 0, p50: 0, p95: 0 });
  });
});

describe("change and deltaTone", () => {
  it("returns null when there is no baseline", () => {
    expect(change(5, 0)).toBeNull();
    expect(change(150, 100)).toBe(0.5);
  });
  it("treats more traffic as good but more errors or latency as bad", () => {
    expect(deltaTone("requests", 0.2)).toBe("good");
    expect(deltaTone("errorRate", 0.2)).toBe("bad");
    expect(deltaTone("latency", -0.1)).toBe("good");
  });
  it("calls tiny moves and missing baselines neutral", () => {
    expect(deltaTone("requests", 0.001)).toBe("neutral");
    expect(deltaTone("errorRate", null)).toBe("neutral");
  });
});

describe("parseRange", () => {
  it("accepts known ranges and falls back to 14 for junk", () => {
    expect(parseRange("30")).toBe(30);
    expect(parseRange(["7", "30"])).toBe(7);
    expect(parseRange("999")).toBe(14);
    expect(parseRange(undefined)).toBe(14);
  });
});

describe("niceTicks", () => {
  it("rounds up to clean values starting at zero and always covers the max", () => {
    expect(niceTicks(9800)).toEqual([0, 2500, 5000, 7500, 10000]);
    expect(niceTicks(87)).toEqual([0, 25, 50, 75, 100]);
    const t = niceTicks(1234);
    expect(t[0]).toBe(0);
    expect(t[t.length - 1]).toBeGreaterThanOrEqual(1234);
  });
  it("survives an empty series", () => {
    expect(niceTicks(0)).toEqual([0, 1]);
  });
});

describe("formatters", () => {
  it("compacts thousands and millions", () => {
    expect(formatCompact(12900)).toBe("12.9K");
    expect(formatCompact(4_200_000)).toBe("4.2M");
    expect(formatCompact(1284)).toBe("1.3K");
    expect(formatCompact(87)).toBe("87");
  });
  it("uses full numbers on a small axis and compact on a large one", () => {
    expect(axisFormatter(5000)(2500)).toBe("2,500");
    expect(axisFormatter(20000)(10000)).toBe("10K");
  });
});

describe("geometry", () => {
  it("linear maps a domain onto a range, inverted for SVG y", () => {
    const y = linear([0, 100], [200, 0]);
    expect([y(0), y(50), y(100)]).toEqual([200, 100, 0]);
  });
  it("linePath breaks at nulls instead of bridging them", () => {
    expect(linePath([0, 10, 20], [5, null, 7])).toBe("M0.0 5.0M20.0 7.0");
  });
  it("areaPath closes down to the baseline", () => {
    expect(areaPath([0, 10], [5, 3], 20)).toBe("M0.0 5.0L10.0 3.0L10.0 20L0.0 20Z");
  });
  it("columnPath rounds only the top and vanishes at zero height", () => {
    expect(columnPath(0, 10, 20, 20)).toBe("");
    expect(columnPath(0, 10, 0, 20)).toContain("Q");
  });
  it("nearestIndex snaps the pointer to a data point and clamps to the ends", () => {
    expect(nearestIndex(0, 0, 100, 5)).toBe(0);
    expect(nearestIndex(26, 0, 100, 5)).toBe(1);
    expect(nearestIndex(999, 0, 100, 5)).toBe(4);
    expect(nearestIndex(-50, 0, 100, 5)).toBe(0);
    expect(nearestIndex(10, 0, 100, 1)).toBe(0);
  });
});
