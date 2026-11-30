import { z } from "zod";
import { shq } from "@/lib/logs/format";
import type { HeaderPair, HttpMethod } from "@/lib/supabase/types";

export const METHODS: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE"];
export const BASE_PATH = "/api/v1";
export const hasBody = (m: HttpMethod) => m !== "GET" && m !== "DELETE";

export type HeaderRow = HeaderPair & { id: string; enabled: boolean };

/** Headers the browser owns. fetch silently drops or throws on these, so offering them would be a lie. */
const FORBIDDEN = new Set(["host", "content-length", "connection", "cookie", "origin", "referer", "user-agent", "accept-encoding", "transfer-encoding", "upgrade", "te", "via", "keep-alive", "expect"]);
export const isForbiddenHeader = (name: string) => FORBIDDEN.has(name.toLowerCase()) || /^(sec-|proxy-)/i.test(name);
export const isValidHeaderName = (name: string) => /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name);
/** Credentials never go into saved requests or the shared library. */
export const isSecretHeader = (name: string) => ["authorization", "proxy-authorization", "cookie", "x-api-key"].includes(name.toLowerCase());

/** The headers fetch will actually send. The key field always wins over a hand-typed Authorization header. */
export function buildHeaders(rows: HeaderRow[], secret: string, body: string, method: HttpMethod): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of rows) {
    const k = r.key.trim();
    if (!r.enabled || !k || !isValidHeaderName(k) || isForbiddenHeader(k)) continue;
    out[k] = r.value;
  }
  const names = new Set(Object.keys(out).map((k) => k.toLowerCase()));
  if (secret.trim()) {
    for (const k of Object.keys(out)) if (k.toLowerCase() === "authorization") delete out[k];
    out.Authorization = `Bearer ${secret.trim()}`;
  }
  if (hasBody(method) && body.trim() && !names.has("content-type")) out["Content-Type"] = "application/json";
  return out;
}

/** Path the person typed, normalised to a same-origin path under /api/v1. Returns an error string if it cannot be one. */
export function resolvePath(input: string): { ok: true; path: string } | { ok: false; error: string } {
  const p = input.trim();
  if (!p) return { ok: false, error: "Enter a path, like /balance" };
  if (!p.startsWith("/")) return { ok: false, error: "The path must start with /" };
  if (p.startsWith("//") || /^\/[a-z][a-z0-9+.-]*:/i.test(p) || p.includes("\\")) return { ok: false, error: "Use a path under /v1, not a full URL" };
  if (/\s/.test(p)) return { ok: false, error: "The path cannot contain spaces. Encode them as %20." };
  return { ok: true, path: p };
}

export function toCurl(args: { method: HttpMethod; path: string; headers: Record<string, string>; body: string; origin: string }): string {
  const parts = [`curl -X ${args.method} ${shq(`${args.origin}${BASE_PATH}${args.path}`)}`];
  for (const [k, v] of Object.entries(args.headers)) parts.push(`  -H ${shq(k.toLowerCase() === "authorization" ? "Authorization: Bearer $API_KEY" : `${k}: ${v}`)}`);
  if (hasBody(args.method) && args.body.trim()) parts.push(`  -d ${shq(args.body)}`);
  return parts.join(" \\\n");
}

export const savedRequestSchema = z.object({
  name: z.string().trim().min(1, "Give it a name").max(80, "Keep it under 80 characters"),
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
  path: z.string().max(1024).refine((p) => resolvePath(p).ok, "That path is not valid"),
  headers: z.array(z.object({ key: z.string().max(100), value: z.string().max(1000) })).max(20),
  body: z.string().max(20000).optional(),
});
export type SavedRequestInput = z.infer<typeof savedRequestSchema>;

/** Strip credentials before anything is saved or shared. */
export const withoutSecrets = (headers: HeaderPair[]) => headers.filter((h) => h.key.trim() && !isSecretHeader(h.key));

export const formatBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

export type TryRequest = { method: HttpMethod; path: string; body: string };

/** Deep link into the tester, used by the docs' "Try it" buttons. */
export const tryUrl = (r: TryRequest) => {
  const q = new URLSearchParams({ m: r.method, p: r.path });
  if (r.body.trim()) q.set("b", r.body);
  return `/tester?${q.toString()}`;
};

/**
 * Reads a "Try it" link back into a request. The URL is attacker-controllable (anyone can send you a link),
 * so every field is validated and nothing is ever sent automatically: it only fills the form.
 */
export function parseTryParams(sp: Record<string, string | string[] | undefined>): TryRequest | null {
  const one = (k: string) => (Array.isArray(sp[k]) ? (sp[k] as string[])[0] : (sp[k] as string | undefined));
  const method = one("m")?.toUpperCase();
  const path = one("p");
  if (!method || !path || !(METHODS as string[]).includes(method)) return null;
  if (!resolvePath(path).ok || path.length > 1024) return null;
  const body = one("b") ?? "";
  return { method: method as HttpMethod, path: path.trim(), body: hasBody(method as HttpMethod) ? body.slice(0, 4000) : "" };
}
