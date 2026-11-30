/** Never persist credentials: the logs table is readable by every member of a workspace. */
const SENSITIVE = new Set(["authorization", "cookie", "set-cookie", "proxy-authorization", "x-api-key"]);

export function redactHeaders(headers: Headers | Record<string, string>): Record<string, string> {
  const entries = headers instanceof Headers ? [...headers.entries()] : Object.entries(headers);
  const out: Record<string, string> = {};
  for (const [k, v] of entries) out[k.toLowerCase()] = SENSITIVE.has(k.toLowerCase()) ? "[redacted]" : v.slice(0, 500);
  return out;
}

export function truncate(s: string, max = 4096): string {
  return s.length <= max ? s : `${s.slice(0, max)}\n[truncated ${s.length - max} characters]`;
}

/** "Bearer sk_live_..." in, the secret out, or null for anything malformed. Case-insensitive scheme per RFC 7235. */
export function parseBearer(header: string | null): string | null {
  const m = header?.match(/^bearer\s+(sk_(?:live|test)_[A-Za-z0-9_-]{16,})\s*$/i);
  return m ? m[1] : null;
}

export const clientIp = (h: Headers) => h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || null;
