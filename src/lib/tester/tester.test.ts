import { formatJson, jsonProblem, tokenizeJson } from "./json";
import { buildHeaders, formatBytes, hasBody, isSecretHeader, parseTryParams, resolvePath, savedRequestSchema, toCurl, tryUrl, withoutSecrets, type HeaderRow } from "./request";
import { MAX_HISTORY, parseHistory, pushHistory, type HistoryEntry } from "./history";
import { EXAMPLES } from "@/config/examples";

describe("tokenizeJson", () => {
  it("is lossless, even for invalid or half-typed JSON", () => {
    for (const src of ['{"a": 1, "b": [true, null, "x"]}', '{\n  "a": \n', '{"unterminated', "plain text here", "", '  \n\t{"a":1}  ']) {
      expect(tokenizeJson(src).map((t) => t.text).join("")).toBe(src);
    }
  });
  it("tells keys from string values", () => {
    const toks = tokenizeJson('{"name": "Ada", "n": 1}').filter((t) => t.kind !== "space" && t.kind !== "punct");
    expect(toks.map((t) => [t.text, t.kind])).toEqual([['"name"', "key"], ['"Ada"', "string"], ['"n"', "key"], ["1", "number"]]);
  });
  it("classifies numbers, literals and punctuation", () => {
    const kinds = Object.fromEntries(tokenizeJson("[-1.5e3, true, false, null]").filter((t) => t.kind !== "space").map((t) => [t.text, t.kind]));
    expect(kinds).toMatchObject({ "-1.5e3": "number", true: "literal", false: "literal", null: "literal", "[": "punct", ",": "punct" });
  });
  it("handles escaped quotes inside strings", () => {
    const toks = tokenizeJson('{"a": "he said \\"hi\\""}');
    expect(toks.find((t) => t.text.includes("hi"))?.kind).toBe("string");
  });
});

describe("jsonProblem", () => {
  it("is null for empty and valid text", () => {
    expect(jsonProblem("")).toBeNull();
    expect(jsonProblem("   ")).toBeNull();
    expect(jsonProblem('{"a": [1, 2]}')).toBeNull();
  });
  it("reports a 1-based line and column near the fault", () => {
    const p = jsonProblem('{\n  "a": 1,\n  "b": oops\n}');
    expect(p).not.toBeNull();
    expect(p!.line).toBe(3);
    expect(p!.column).toBeGreaterThan(5);
    expect(p!.message).not.toMatch(/position \d+/);
  });
  it("points at the end of the text when it is cut short", () => {
    expect(jsonProblem('{"a": 1,')).toMatchObject({ line: 1, column: 9 });
    expect(jsonProblem('{"a": "never closed')).toMatchObject({ message: "Unterminated string" });
  });
  it("gives specific, actionable messages", () => {
    expect(jsonProblem("{'a': 1}")?.message).toMatch(/property name in double quotes/);
    expect(jsonProblem('{"a" 1}')?.message).toMatch(/Expected ':'/);
    expect(jsonProblem('{"a": 1 "b": 2}')?.message).toMatch(/Expected ',' or '}'/);
    expect(jsonProblem("[1, 2,]")?.message).toMatch(/Unexpected character '\]'/);
    expect(jsonProblem('{"a": 1} extra')?.message).toMatch(/after the JSON value/);
    expect(jsonProblem('{"a": 01}')).not.toBeNull();
  });
  it("agrees with JSON.parse on what is valid, across a corpus of tricky inputs", () => {
    const corpus = ['{}', '[]', '0', '-0', '1e5', '1E+5', '-1.5e-3', '"x"', 'true', 'null', '[1,2,3]', '{"a":{"b":[{"c":null}]}}', ' \n\t{"a" : 1 }\n', '"\\u00e9"', '"\\n"', '"a\\"b"',
      '', '{', '}', '[', '[,]', '[1,]', '{"a":1,}', '{a:1}', "{'a':1}", '01', '1.', '.5', '+1', '-', '1e', '"\\x"', '"\\u12"', '"a\nb"', 'True', 'nul', 'undefined', 'NaN', '{"a":1}{"b":2}', '[1 2]', '{"a":1 "b":2}', '"unterminated', '{"a":}', '[1,,2]', '\u2003{}', '// c\n{}'];
    for (const text of corpus) {
      const mine = text.trim() === "" ? true : jsonProblem(text) === null;
      let native = true;
      try {
        if (text.trim() !== "") JSON.parse(text);
      } catch {
        native = false;
      }
      expect({ text, valid: mine }).toEqual({ text, valid: native });
    }
  });
});

describe("formatJson", () => {
  it("indents valid JSON and refuses invalid", () => {
    expect(formatJson('{"a":1,"b":[1,2]}')).toBe('{\n  "a": 1,\n  "b": [\n    1,\n    2\n  ]\n}');
    expect(formatJson("{oops")).toBeNull();
  });
});

describe("buildHeaders", () => {
  const row = (key: string, value: string, enabled = true): HeaderRow => ({ id: key, key, value, enabled });
  it("adds the bearer token and a JSON content type when there is a body", () => {
    expect(buildHeaders([], "sk_test_abc", '{"a":1}', "POST")).toEqual({ Authorization: "Bearer sk_test_abc", "Content-Type": "application/json" });
  });
  it("does not add a content type for bodiless methods or empty bodies", () => {
    expect(buildHeaders([], "k", '{"a":1}', "GET")).toEqual({ Authorization: "Bearer k" });
    expect(buildHeaders([], "k", "  ", "POST")).toEqual({ Authorization: "Bearer k" });
  });
  it("respects a typed Content-Type and skips disabled, empty, invalid and browser-owned headers", () => {
    const out = buildHeaders([row("content-type", "text/plain"), row("X-Debug", "1"), row("X-Off", "1", false), row("", "x"), row("Bad Name", "x"), row("Cookie", "a=1"), row("Host", "evil"), row("Sec-Fetch-Mode", "x")], "", "hi", "POST");
    expect(out).toEqual({ "content-type": "text/plain", "X-Debug": "1" });
  });
  it("lets the key field override a hand-typed Authorization header, in any casing", () => {
    expect(buildHeaders([row("authorization", "Bearer old")], "sk_new", "", "GET")).toEqual({ Authorization: "Bearer sk_new" });
  });
  it("keeps a typed Authorization header when no key is entered", () => {
    expect(buildHeaders([row("Authorization", "Bearer typed")], "", "", "GET")).toEqual({ Authorization: "Bearer typed" });
  });
});

describe("resolvePath", () => {
  it("accepts ordinary paths with query strings", () => {
    expect(resolvePath("/charges?limit=2")).toEqual({ ok: true, path: "/charges?limit=2" });
    expect(resolvePath("  /balance ")).toEqual({ ok: true, path: "/balance" });
  });
  it.each([["", "empty"], ["balance", "no leading slash"], ["//evil.com/x", "protocol-relative"], ["https://evil.com", "absolute URL"], ["/javascript:alert(1)", "scheme-like segment"], ["/a\\b", "backslash"], ["/has space", "whitespace"]])("rejects %s (%s)", (p) => {
    expect(resolvePath(p).ok).toBe(false);
  });
});

describe("toCurl", () => {
  it("builds a runnable command with a placeholder, never the real key", () => {
    const c = toCurl({ method: "POST", path: "/charges", headers: { Authorization: "Bearer sk_live_realsecretvalue", "Content-Type": "application/json" }, body: '{"amount":500}', origin: "https://app.example.com" });
    expect(c).toContain("curl -X POST 'https://app.example.com/api/v1/charges'");
    expect(c).toContain("Authorization: Bearer $API_KEY");
    expect(c).not.toContain("realsecretvalue");
    expect(c).toContain(`-d '{"amount":500}'`);
  });
  it("omits the body for GET", () => {
    expect(toCurl({ method: "GET", path: "/balance", headers: {}, body: '{"x":1}', origin: "http://localhost:3000" })).not.toContain("-d");
  });
});

describe("secrets never get saved", () => {
  it("recognises credential headers in any casing and strips them", () => {
    expect(isSecretHeader("AUTHORIZATION")).toBe(true);
    expect(isSecretHeader("X-Api-Key")).toBe(true);
    expect(isSecretHeader("Accept")).toBe(false);
    expect(withoutSecrets([{ key: "Authorization", value: "Bearer x" }, { key: "Accept", value: "*/*" }, { key: "", value: "x" }])).toEqual([{ key: "Accept", value: "*/*" }]);
  });
  it("validates saved requests", () => {
    const ok = { name: "List charges", method: "GET", path: "/charges", headers: [] };
    expect(savedRequestSchema.safeParse(ok).success).toBe(true);
    expect(savedRequestSchema.safeParse({ ...ok, name: "  " }).success).toBe(false);
    expect(savedRequestSchema.safeParse({ ...ok, path: "//evil.com" }).success).toBe(false);
    expect(savedRequestSchema.safeParse({ ...ok, method: "TRACE" }).success).toBe(false);
  });
});

describe("history", () => {
  const e = (path: string, body = "", at = 1): HistoryEntry => ({ id: path + at, at, method: "GET", path, body, headers: [], status: 200, ms: 10 });
  it("puts the newest first and collapses an identical re-send instead of duplicating it", () => {
    const list = pushHistory(pushHistory([], e("/a", "", 1)), e("/b", "", 2));
    expect(list.map((x) => x.path)).toEqual(["/b", "/a"]);
    expect(pushHistory(list, e("/a", "", 3)).map((x) => x.path)).toEqual(["/a", "/b"]);
  });
  it("treats a different body as a different request", () => {
    expect(pushHistory([e("/a", "x")], e("/a", "y"))).toHaveLength(2);
  });
  it("caps the list", () => {
    let list: HistoryEntry[] = [];
    for (let i = 0; i < MAX_HISTORY + 10; i++) list = pushHistory(list, e(`/p${i}`, "", i));
    expect(list).toHaveLength(MAX_HISTORY);
    expect(list[0].path).toBe(`/p${MAX_HISTORY + 9}`);
  });
  it("survives corrupt or hostile storage without throwing", () => {
    expect(parseHistory(null)).toEqual([]);
    expect(parseHistory("{not json")).toEqual([]);
    expect(parseHistory('{"a":1}')).toEqual([]);
    expect(parseHistory(JSON.stringify([e("/ok"), { garbage: true }, { ...e("/x"), method: "TRACE" }]))).toHaveLength(1);
  });
});

describe("helpers and examples", () => {
  it("hasBody and formatBytes", () => {
    expect(hasBody("POST")).toBe(true);
    expect(hasBody("GET")).toBe(false);
    expect([formatBytes(512), formatBytes(2048), formatBytes(3 * 1024 * 1024)]).toEqual(["512 B", "2.0 KB", "3.0 MB"]);
  });
  it("every example has a valid path and, where present, valid JSON", () => {
    for (const ex of EXAMPLES) {
      expect(resolvePath(ex.path).ok).toBe(true);
      if (ex.body) expect(jsonProblem(ex.body)).toBeNull();
    }
    expect(new Set(EXAMPLES.map((x) => x.id)).size).toBe(EXAMPLES.length);
  });
});

describe('"Try it" deep links', () => {
  const parse = (url: string) => parseTryParams(Object.fromEntries(new URL(url, "http://x").searchParams));
  it("round-trips a request, including a JSON body with awkward characters", () => {
    const req = { method: "POST" as const, path: "/charges?x=1&y=2", body: '{"description":"a & b = c","n":1}' };
    expect(parse(tryUrl(req))).toEqual(req);
  });
  it("omits the body param for bodiless requests and drops a body smuggled onto a GET", () => {
    expect(tryUrl({ method: "GET", path: "/balance", body: "" })).toBe("/tester?m=GET&p=%2Fbalance");
    expect(parse("/tester?m=GET&p=/balance&b=%7B%7D")).toEqual({ method: "GET", path: "/balance", body: "" });
  });
  it.each([
    ["/tester", "no params"],
    ["/tester?m=GET", "no path"],
    ["/tester?m=TRACE&p=/x", "unsupported method"],
    ["/tester?m=GET&p=//evil.com", "protocol-relative path"],
    ["/tester?m=GET&p=https://evil.com", "absolute URL"],
    ["/tester?m=GET&p=nope", "no leading slash"],
  ])("rejects %s (%s) by returning null, never throwing", (url) => {
    expect(parse(url)).toBeNull();
  });
  it("caps an oversized body so a crafted link cannot flood the editor", () => {
    expect(parse(`/tester?m=POST&p=/charges&b=${"x".repeat(9000)}`)?.body).toHaveLength(4000);
  });
  it("accepts a lowercase method", () => {
    expect(parse("/tester?m=post&p=/charges")?.method).toBe("POST");
  });
});
