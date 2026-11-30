import { isActive, navItems } from "./nav";

describe("nav", () => {
  it("has unique hrefs", () => {
    const hrefs = navItems.map((n) => n.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
  it("matches nested routes but not lookalike prefixes", () => {
    expect(isActive("/keys", "/keys")).toBe(true);
    expect(isActive("/keys/abc", "/keys")).toBe(true);
    expect(isActive("/keystone", "/keys")).toBe(false);
  });
});
