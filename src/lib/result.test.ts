import { fail, unwrap } from "./result";

describe("fail", () => {
  it.each([
    ["42501", /permission/i],
    ["23505", /already exists/i],
    ["23514", /rejected/i],
    ["23503", /no longer exists/i],
  ])("maps Postgres %s to a human message", (code, pattern) => {
    expect(fail({ code })).toMatchObject({ ok: false, error: expect.stringMatching(pattern) });
  });
  it("hides unknown errors behind a generic message instead of leaking internals", () => {
    const r = fail({ code: "XX000", message: 'relation "secret_table" does not exist' });
    expect(r.error).not.toMatch(/secret_table/);
    expect(r.error).toMatch(/went wrong/i);
  });
});

describe("unwrap", () => {
  it("returns data for ok results and throws the message for failures", () => {
    expect(unwrap({ ok: true, data: 42 })).toBe(42);
    expect(() => unwrap({ ok: false, error: "nope" })).toThrow("nope");
  });
});
