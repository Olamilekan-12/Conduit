import { fieldErrors, safeNext, signInSchema, signUpSchema } from "./schemas";

describe("signUpSchema", () => {
  it("normalises email casing and whitespace", () => {
    const r = signUpSchema.parse({ email: "  Ada@Example.COM ", password: "correct horse 9" });
    expect(r.email).toBe("ada@example.com");
  });
  it.each([
    ["short1", "Use at least 10 characters"],
    ["onlyletterslong", "Include at least one letter and one number"],
    ["1234567890123", "Include at least one letter and one number"],
  ])("rejects %s", (password, message) => {
    const r = signUpSchema.safeParse({ email: "a@b.co", password });
    expect(r.success).toBe(false);
    if (!r.success) expect(fieldErrors(r.error).password).toBe(message);
  });
});

describe("signInSchema", () => {
  it("reports the first error per field", () => {
    const r = signInSchema.safeParse({ email: "nope", password: "" });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(fieldErrors(r.error)).toEqual({ email: "Enter a valid email address", password: "Enter your password" });
    }
  });
});

describe("safeNext", () => {
  it("keeps same-origin paths", () => {
    expect(safeNext("/keys?new=1")).toBe("/keys?new=1");
  });
  it.each(["//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", undefined, 42])(
    "rejects %s",
    (v) => {
      expect(safeNext(v)).toBe("/overview");
    },
  );
});
