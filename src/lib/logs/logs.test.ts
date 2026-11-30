import { computeWindow, scrollToReveal } from "@/lib/virtual";
import { DEFAULT_FILTERS, escapeLike, isFiltered, matchesFilters, parseFilters, rangeSince, statusBounds, toParams, type LogFilters } from "./filters";
import { prettyBody, toCurl } from "./format";

const KEY = "11111111-1111-4111-8111-111111111111";
const f = (o: Partial<LogFilters> = {}): LogFilters => ({ ...DEFAULT_FILTERS, ...o });
const row = (o = {}) => ({ method: "GET" as const, path: "/v1/charges", status: 200, api_key_id: KEY, created_at: "2026-11-30T12:00:00Z", ...o });

describe("parseFilters", () => {
  it("falls back to defaults for junk instead of throwing", () => {
    expect(parseFilters({ status: "9xx", method: "HACK", key: "not-a-uuid", range: "forever" })).toEqual(DEFAULT_FILTERS);
  });
  it("accepts valid values from URLSearchParams and plain objects", () => {
    const expected = f({ status: "5xx", method: "POST", key: KEY, range: "1h", q: "charges" });
    expect(parseFilters(new URLSearchParams(`status=5xx&method=POST&key=${KEY}&range=1h&q=charges`))).toEqual(expected);
    expect(parseFilters({ status: ["5xx"], method: "POST", key: KEY, range: "1h", q: "charges" })).toEqual(expected);
  });
  it("caps the search length", () => {
    expect(parseFilters({ q: "a".repeat(500) }).q).toHaveLength(120);
  });
});

describe("toParams", () => {
  it("round-trips, writing null for defaults so a clean view has a clean URL", () => {
    expect(toParams(DEFAULT_FILTERS)).toEqual({ q: null, status: null, method: null, key: null, range: null });
    const custom = f({ status: "4xx", range: "24h" });
    const p = toParams(custom);
    expect(p).toMatchObject({ status: "4xx", range: "24h", method: null });
    const sp = new URLSearchParams(Object.entries(p).filter(([, v]) => v !== null) as [string, string][]);
    expect(parseFilters(sp)).toEqual(custom);
  });
  it("isFiltered ignores the default range", () => {
    expect(isFiltered(DEFAULT_FILTERS)).toBe(false);
    expect(isFiltered(f({ q: "x" }))).toBe(true);
  });
});

describe("statusBounds and rangeSince", () => {
  it("maps classes to half-open ranges", () => {
    expect(statusBounds("all")).toBeNull();
    expect(statusBounds("4xx")).toEqual([400, 500]);
    expect(statusBounds("2xx")).toEqual([200, 300]);
  });
  it("subtracts the range from now", () => {
    expect(rangeSince("24h", Date.parse("2026-11-30T12:00:00Z"))).toBe("2026-11-29T12:00:00.000Z");
  });
});

describe("escapeLike", () => {
  it("makes wildcards literal so searching 100% does not match everything", () => {
    expect(escapeLike("100%_done")).toBe("100\\%\\_done");
    expect(escapeLike("a\\b")).toBe("a\\\\b");
    expect(escapeLike("/v1/charges")).toBe("/v1/charges");
  });
});

describe("matchesFilters (the client-side twin of the SQL query)", () => {
  const since = "2026-11-29T00:00:00Z";
  it("accepts a row that passes every filter", () => {
    expect(matchesFilters(row(), f({ status: "2xx", method: "GET", key: KEY, q: "CHARGES" }), since)).toBe(true);
  });
  it.each([
    ["status class", f({ status: "5xx" })],
    ["method", f({ method: "POST" })],
    ["key", f({ key: "22222222-2222-4222-8222-222222222222" })],
    ["search", f({ q: "customers" })],
  ])("rejects on %s", (_n, filters) => {
    expect(matchesFilters(row(), filters, since)).toBe(false);
  });
  it("rejects rows older than the window", () => {
    expect(matchesFilters(row({ created_at: "2026-11-01T00:00:00Z" }), DEFAULT_FILTERS, since)).toBe(false);
  });
});

describe("computeWindow", () => {
  it("renders only the visible rows plus overscan, offset to the right place", () => {
    const w = computeWindow(440, 400, 44, 1000, 5);
    expect(w).toEqual({ start: 5, end: 25, offsetTop: 220, total: 44000 });
  });
  it("clamps at both ends and for short lists", () => {
    expect(computeWindow(0, 400, 44, 1000, 6).start).toBe(0);
    expect(computeWindow(999999, 400, 44, 100, 6).end).toBe(100);
    expect(computeWindow(0, 400, 44, 3, 6)).toMatchObject({ start: 0, end: 3 });
    expect(computeWindow(0, 400, 44, 0, 6)).toMatchObject({ start: 0, end: 0, total: 0 });
  });
});

describe("scrollToReveal", () => {
  it("scrolls minimally and leaves an already-visible row alone", () => {
    expect(scrollToReveal(5, 0, 400, 44)).toBe(0);
    expect(scrollToReveal(20, 0, 400, 44)).toBe(20 * 44 + 44 - 400);
    expect(scrollToReveal(2, 500, 400, 44)).toBe(88);
  });
  it("accounts for a sticky header", () => {
    expect(scrollToReveal(10, 440, 400, 44, 36)).toBe(440 - 36);
  });
});

describe("prettyBody", () => {
  it("indents JSON and leaves non-JSON untouched", () => {
    expect(prettyBody('{"a":1}')).toBe('{\n  "a": 1\n}');
    expect(prettyBody("plain text")).toBe("plain text");
    expect(prettyBody(null)).toBe("");
  });
});

describe("toCurl", () => {
  it("builds a runnable command and never embeds a stored credential", () => {
    const c = toCurl({ method: "POST", path: "/v1/charges", request_headers: { "content-type": "application/json", Authorization: "Bearer leaked" }, request_body: '{"amount":2400}' });
    expect(c).toContain("curl -X POST 'https://api.example.com/v1/charges'");
    expect(c).toContain("Authorization: Bearer $API_KEY");
    expect(c).not.toContain("leaked");
    expect(c).toContain("-d '{\"amount\":2400}'");
  });
  it("escapes single quotes so a body cannot break out of the shell string", () => {
    const c = toCurl({ method: "POST", path: "/x", request_headers: {}, request_body: "it's" });
    expect(c).toContain(`'it'\\''s'`);
  });
});

describe("time formatting", () => {
  it("is always UTC so server and browser render identical text", async () => {
    const { clockTime, fullTime } = await import("./format");
    expect(clockTime("2026-11-30T23:30:05Z")).toBe("23:30:05");
    expect(fullTime("2026-11-30T23:30:05Z")).toMatch(/UTC$/);
  });
});
