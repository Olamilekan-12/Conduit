import { toCurl, BASE_PATH } from "@/lib/tester/request";
import type { Endpoint } from "@/config/api-spec";

const pad = (s: string, n: number) => s.split("\n").map((l, i) => (i ? " ".repeat(n) + l : l)).join("\n");

/** JSON value as Python source: true/false/null become True/False/None, and strings are escaped by JSON rules. */
export function toPython(v: unknown, indent = 0): string {
  if (v === null) return "None";
  if (typeof v === "boolean") return v ? "True" : "False";
  if (typeof v === "number" || typeof v === "string") return JSON.stringify(v);
  const sp = " ".repeat(indent + 4);
  if (Array.isArray(v)) return v.length ? `[\n${v.map((x) => sp + toPython(x, indent + 4)).join(",\n")},\n${" ".repeat(indent)}]` : "[]";
  const entries = Object.entries(v as Record<string, unknown>);
  return entries.length ? `{\n${entries.map(([k, x]) => `${sp}${JSON.stringify(k)}: ${toPython(x, indent + 4)}`).join(",\n")},\n${" ".repeat(indent)}}` : "{}";
}

export type Samples = { curl: string; javascript: string; python: string };

/** Three languages from one description. The key is always read from the environment, so no sample ever contains a secret. */
export function codeSamples(e: Pick<Endpoint, "method" | "samplePath" | "sampleBody">, origin: string): Samples {
  const url = `${origin}${BASE_PATH}${e.samplePath}`;
  const body = e.sampleBody;

  const curl = toCurl({ method: e.method, path: e.samplePath, headers: { Authorization: "Bearer $API_KEY", ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : "", origin });

  const jsHeaders = body ? `{\n    Authorization: \`Bearer \${process.env.API_KEY}\`,\n    "Content-Type": "application/json",\n  }` : `{ Authorization: \`Bearer \${process.env.API_KEY}\` }`;
  const javascript = [
    `const res = await fetch("${url}", {`,
    `  method: "${e.method}",`,
    `  headers: ${pad(jsHeaders, 2)},`,
    ...(body ? [`  body: JSON.stringify(${pad(JSON.stringify(body, null, 2), 2)}),`] : []),
    `});`,
    ``,
    `if (!res.ok) throw new Error((await res.json()).error.message);`,
    `const data = await res.json();`,
  ].join("\n");

  const python = [
    `import os`,
    `import requests`,
    ``,
    `res = requests.${e.method.toLowerCase()}(`,
    `    "${url}",`,
    `    headers={"Authorization": f"Bearer {os.environ['API_KEY']}"},`,
    ...(body ? [`    json=${pad(toPython(body, 0), 4)},`] : []),
    `)`,
    `res.raise_for_status()`,
    `data = res.json()`,
  ].join("\n");

  return { curl, javascript, python };
}

/**
 * Examples must read the same every build, so volatile fields are pinned. Timestamps are always
 * relative to "now", so they are always pinned. Ids are only pinned when asked: list and get ids are
 * derived from stable seed data and already match the request shown beside them, but a POST invents a
 * random id each time.
 */
export function stabilize(value: unknown, pinIds = true): unknown {
  const ID = /^(ch|cus|in|evt|po)_[a-z0-9]+$/;
  const walk = (v: unknown, key?: string): unknown => {
    if (Array.isArray(v)) return v.map((x) => walk(x));
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)]));
    if (typeof v === "number" && (key === "created" || key === "arrival_date")) return 1796000000;
    if (pinIds && typeof v === "string" && key === "id" && ID.test(v)) return `${v.split("_")[0]}_3kd92ma1`;
    return v;
  };
  return walk(value);
}
