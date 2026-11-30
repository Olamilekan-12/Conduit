import type { RequestLog } from "@/lib/supabase/types";

/** Pretty-print JSON bodies, leave everything else exactly as it was received. */
export function prettyBody(body: string | null): string {
  if (!body) return "";
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
}

export const shq = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

/** A runnable curl for the request. The Authorization header is never stored, so it is added as a placeholder. */
export function toCurl(log: Pick<RequestLog, "method" | "path" | "request_headers" | "request_body">, origin = "https://api.example.com"): string {
  const parts = [`curl -X ${log.method} ${shq(origin + log.path)}`, `  -H ${shq("Authorization: Bearer $API_KEY")}`];
  const headers = log.request_headers && typeof log.request_headers === "object" && !Array.isArray(log.request_headers) ? log.request_headers : {};
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === "authorization") continue;
    parts.push(`  -H ${shq(`${k}: ${String(v)}`)}`);
  }
  if (log.request_body) parts.push(`  -d ${shq(log.request_body)}`);
  return parts.join(" \\\n");
}

// Always UTC: the server and the viewer can be in different zones, and logs are compared across machines.
export const clockTime = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour12: false, timeZone: "UTC" });
export const fullTime = (iso: string) => `${new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "medium", timeZone: "UTC" })} UTC`;
