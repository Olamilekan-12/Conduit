import { COMMON_ERRORS, ENDPOINTS } from "@/config/api-spec";
import { ALL_SCOPES } from "@/config/scopes";
import { route, type ApiKeyCtx } from "@/lib/api/router";
import { codeSamples, stabilize, toPython } from "./samples";
import { jsonProblem } from "@/lib/tester/json";
import { resolvePath } from "@/lib/tester/request";
import { RATE_LIMIT } from "@/lib/api/handler-constants";

const ctx: ApiKeyCtx = { keyId: "k", workspaceId: "w", environment: "test" };
const call = (method: string, path: string, body = "") => {
  const [p, q] = path.split("?");
  return route({ method, segments: p.split("/").filter(Boolean), query: new URLSearchParams(q ?? ""), body }, ctx);
};
const errCode = (r: { body: unknown }) => (r.body as { error: { code: string } }).error.code;

describe("the docs cannot drift from the API", () => {
  it.each(ENDPOINTS.map((e) => [e.id, e] as const))("%s: the documented example really succeeds", (_id, e) => {
    const res = call(e.method, e.samplePath, e.sampleBody ? JSON.stringify(e.sampleBody) : "");
    // GET-by-id examples use stable seeded ids, so they must resolve too.
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
  });

  it("every documented error is reproducible and matches the router's status and code", () => {
    let checked = 0;
    for (const e of ENDPOINTS) {
      for (const err of e.errors) {
        if (!err.reproduce) continue;
        const res = call(e.method, err.reproduce.path ?? e.samplePath, err.reproduce.body ?? "");
        expect({ endpoint: e.id, status: res.status, code: errCode(res) }).toEqual({ endpoint: e.id, status: err.status, code: err.code });
        checked++;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(8);
  });

  it("method_not_allowed claims hold", () => {
    expect(call("POST", "/ping").status).toBe(405);
    expect(call("DELETE", "/balance").status).toBe(405);
  });
});

describe("the spec is internally consistent", () => {
  it("has unique ids and valid sample paths and bodies", () => {
    expect(new Set(ENDPOINTS.map((e) => e.id)).size).toBe(ENDPOINTS.length);
    for (const e of ENDPOINTS) {
      expect(resolvePath(e.samplePath).ok, e.id).toBe(true);
      if (e.sampleBody) expect(jsonProblem(JSON.stringify(e.sampleBody)), e.id).toBeNull();
    }
  });
  it("only names scopes that exist, and gives every write endpoint a body description", () => {
    for (const e of ENDPOINTS) {
      if (e.scope) expect(ALL_SCOPES, e.id).toContain(e.scope);
      if (e.method === "POST") expect(e.body?.length, e.id).toBeGreaterThan(0);
    }
  });
  it("documents the same scope the API enforces (GET needs read, POST needs write)", () => {
    for (const e of ENDPOINTS) if (e.scope) expect(e.scope.endsWith(e.method === "GET" ? ":read" : ":write"), e.id).toBe(true);
  });
  it("documents the real rate limit", () => {
    expect(COMMON_ERRORS.find((x) => x.status === 429)?.when).toContain(String(RATE_LIMIT));
  });
});

describe("every scope the API enforces can actually be granted", () => {
  it("a key made with the UI's scope list can call every documented endpoint's scope", () => {
    const needed = new Set(ENDPOINTS.flatMap((e) => (e.scope ? [e.scope] : [])));
    for (const scope of needed) expect(ALL_SCOPES, `no way to grant "${scope}" in the key form`).toContain(scope);
  });
});

describe("code samples", () => {
  const create = ENDPOINTS.find((e) => e.id === "charges-create")!;
  const list = ENDPOINTS.find((e) => e.id === "charges-list")!;
  const s = codeSamples(create, "https://api.example.com");

  it("never contain a real credential, only the env var", () => {
    for (const code of Object.values(s)) expect(code).not.toMatch(/sk_(live|test)_[A-Za-z0-9]{8,}/);
    expect(s.curl).toContain("$API_KEY");
    expect(s.javascript).toContain("process.env.API_KEY");
    expect(s.python).toContain("os.environ['API_KEY']");
  });
  it("point at the right URL and method in all three languages", () => {
    expect(s.curl).toContain("-X POST 'https://api.example.com/api/v1/charges'");
    expect(s.javascript).toContain('fetch("https://api.example.com/api/v1/charges"');
    expect(s.javascript).toContain('method: "POST"');
    expect(s.python).toContain("requests.post(");
  });
  it("carry the sample body, and omit it for GET", () => {
    expect(s.curl).toContain("2400");
    expect(s.javascript).toContain('"amount": 2400');
    expect(s.python).toContain('"amount": 2400');
    const g = codeSamples(list, "https://api.example.com");
    expect(g.curl).not.toContain("-d");
    expect(g.javascript).not.toContain("body:");
    expect(g.python).not.toContain("json=");
  });
  it("the JavaScript sample is syntactically valid", () => {
    // Parsing (not running) proves we did not emit broken code.
    expect(() => new Function(`return (async () => { ${s.javascript.replace(/process\.env\.API_KEY/g, '"k"')} })`)).not.toThrow();
  });
});

describe("toPython", () => {
  it("translates literals and nesting to valid Python source", () => {
    expect(toPython(null)).toBe("None");
    expect(toPython(true)).toBe("True");
    expect(toPython(false)).toBe("False");
    expect(toPython({ a: 1, b: [true, null, "x"], c: {} })).toBe('{\n    "a": 1,\n    "b": [\n        True,\n        None,\n        "x",\n    ],\n    "c": {},\n}');
    expect(toPython("he said \"hi\"")).toBe('"he said \\"hi\\""');
  });
});

describe("stabilize keeps examples self-consistent", () => {
  it("leaves stable ids alone when pinIds is false, so a GET's response id matches its request path", () => {
    const get = ENDPOINTS.find((e) => e.id === "customers-get")!;
    const res = call("GET", get.samplePath);
    const out = stabilize(res.body, false) as { id: string };
    expect(get.samplePath.endsWith(out.id)).toBe(true);
  });
  it("keeps distinct ids in a list distinct", () => {
    const list = stabilize(call("GET", "/customers").body, false) as { data: { id: string }[] };
    expect(new Set(list.data.map((d) => d.id)).size).toBe(list.data.length);
  });
  it("still pins the random id a POST invents, but not its meaning", () => {
    const post = stabilize(call("POST", "/charges", '{"amount":2400,"currency":"usd"}').body, true) as { id: string; amount: number };
    expect(post.id).toBe("ch_3kd92ma1");
    expect(post.amount).toBe(2400);
  });
});

describe("stabilize", () => {
  it("pins volatile ids and timestamps but leaves everything else alone", () => {
    const out = stabilize({ id: "ch_abcd1234", object: "charge", amount: 2400, created: 123, livemode: false, data: [{ id: "cus_zzzz9999", created: 5 }] }) as Record<string, unknown>;
    expect(out).toEqual({ id: "ch_3kd92ma1", object: "charge", amount: 2400, created: 1796000000, livemode: false, data: [{ id: "cus_3kd92ma1", created: 1796000000 }] });
  });
});
