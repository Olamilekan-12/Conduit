import { ALL_SCOPES } from "@/config/scopes";
import { slugify, timeAgo } from "@/lib/format";
import type { ApiKey } from "@/lib/supabase/types";
import { generateKey, hashKey } from "./generate";
import { createKeySchema, expiryToDate } from "./schema";
import { filterKeys, keyStatus } from "./status";

const NOW = Date.parse("2026-11-30T12:00:00Z");
const key = (o: Partial<ApiKey> = {}): ApiKey => ({
  id: "1", workspace_id: "w", name: "Production", environment: "live", prefix: "sk_live_4f9a",
  scopes: ["charges:write"], created_by: null, created_at: "2026-11-01T00:00:00Z",
  last_used_at: null, expires_at: null, revoked_at: null, ...o,
});

describe("generateKey", () => {
  it("returns a prefixed secret whose hash matches and whose prefix is a real prefix", () => {
    const k = generateKey("live");
    expect(k.secret).toMatch(/^sk_live_[A-Za-z0-9_-]{32}$/);
    expect(k.secret.startsWith(k.prefix)).toBe(true);
    expect(k.prefix).toHaveLength(12);
    expect(k.hash).toBe(hashKey(k.secret));
    expect(k.hash).toMatch(/^[0-9a-f]{64}$/);
  });
  it("never repeats", () => {
    const seen = new Set(Array.from({ length: 200 }, () => generateKey("test").secret));
    expect(seen.size).toBe(200);
  });
  it("does not leak the secret into the hash or prefix beyond 12 chars", () => {
    const k = generateKey("test");
    expect(k.prefix.length).toBeLessThan(k.secret.length);
    expect(k.hash).not.toContain(k.secret.slice(12, 20));
  });
});

describe("createKeySchema", () => {
  const base = { name: "CI", environment: "test", scopes: ["events:read"], expiry: "never" };
  it("accepts a valid payload and trims the name", () => {
    expect(createKeySchema.parse({ ...base, name: "  CI  " }).name).toBe("CI");
  });
  it.each([
    [{ name: "   " }, "Give the key a name"],
    [{ scopes: [] }, "Pick at least one scope"],
    [{ scopes: ["root:*"] }, "Unknown scope"],
    [{ environment: "prod" }, undefined],
    [{ expiry: "7" }, undefined],
  ])("rejects %j", (patch, message) => {
    const r = createKeySchema.safeParse({ ...base, ...patch });
    expect(r.success).toBe(false);
    if (!r.success && message) expect(r.error.issues[0].message).toBe(message);
  });
  it("every generated scope id is valid", () => {
    expect(createKeySchema.safeParse({ ...base, scopes: ALL_SCOPES }).success).toBe(true);
  });
});

describe("expiryToDate", () => {
  it("returns null for never and a future ISO date otherwise", () => {
    expect(expiryToDate("never")).toBeNull();
    expect(expiryToDate("30", new Date(NOW))).toBe("2026-12-30T12:00:00.000Z");
  });
});

describe("keyStatus", () => {
  it("prioritises revoked over everything", () => {
    expect(keyStatus(key({ revoked_at: "2026-11-01T00:00:00Z", expires_at: "2027-01-01T00:00:00Z" }), NOW)).toBe("revoked");
  });
  it("distinguishes expired, expiring within 7 days, and active", () => {
    expect(keyStatus(key({ expires_at: "2026-11-29T00:00:00Z" }), NOW)).toBe("expired");
    expect(keyStatus(key({ expires_at: "2026-12-05T00:00:00Z" }), NOW)).toBe("expiring");
    expect(keyStatus(key({ expires_at: "2027-03-01T00:00:00Z" }), NOW)).toBe("active");
    expect(keyStatus(key(), NOW)).toBe("active");
  });
});

describe("filterKeys", () => {
  const keys = [
    key({ id: "a", name: "Production backend" }),
    key({ id: "b", name: "Staging", environment: "test", prefix: "sk_test_91bc" }),
    key({ id: "c", name: "Old mobile app", revoked_at: "2026-11-20T00:00:00Z" }),
    key({ id: "d", name: "Lapsed", expires_at: "2026-11-01T00:00:00Z" }),
  ];
  const ids = (f: Partial<Parameters<typeof filterKeys>[1]>) =>
    filterKeys(keys, { q: "", env: "all", status: "all", ...f }, NOW).map((k) => k.id);
  it("filters by status, treating expired as unusable", () => {
    expect(ids({ status: "active" })).toEqual(["a", "b"]);
    expect(ids({ status: "revoked" })).toEqual(["c", "d"]);
    expect(ids({})).toEqual(["a", "b", "c", "d"]);
  });
  it("filters by environment and by name or prefix, case-insensitively", () => {
    expect(ids({ env: "test" })).toEqual(["b"]);
    expect(ids({ q: "MOBILE" })).toEqual(["c"]);
    expect(ids({ q: "91bc" })).toEqual(["b"]);
  });
});

describe("format", () => {
  it("timeAgo picks the largest sensible unit", () => {
    expect(timeAgo("2026-11-27T12:00:00Z", NOW)).toBe("3 days ago");
    expect(timeAgo("2026-12-14T12:00:00Z", NOW)).toBe("in 14 days");
    expect(timeAgo("2026-11-30T11:59:40Z", NOW)).toBe("just now");
  });
  it("slugify makes url-safe slugs", () => {
    expect(slugify("  Acme & Sons, Inc.! ")).toBe("acme-sons-inc");
    expect(slugify("Café Münch")).toBe("cafe-munch");
  });
});
