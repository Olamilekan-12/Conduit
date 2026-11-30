import { createHmac, timingSafeEqual } from "node:crypto";

/** HMAC-SHA256 over `${timestamp}.${rawBody}`. Binding the timestamp stops a captured request being replayed later. */
export function signPayload(secret: string, timestamp: number, body: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

/** The header sent on every delivery: `t=<unix seconds>,v1=<hex hmac>`. */
export const signatureHeader = (secret: string, body: string, timestamp = Math.floor(Date.now() / 1000)) =>
  `t=${timestamp},v1=${signPayload(secret, timestamp, body)}`;

export type VerifyResult = { ok: true } | { ok: false; reason: "malformed" | "stale" | "mismatch" };

/** What a receiver runs. Constant-time compare, and a tolerance window so old captures are rejected. */
export function verifySignature(secret: string, body: string, header: string, toleranceSeconds = 300, now = Math.floor(Date.now() / 1000)): VerifyResult {
  const parts = Object.fromEntries(header.split(",").map((p) => p.trim().split("=", 2) as [string, string]));
  const t = Number(parts.t);
  const v1 = parts.v1;
  if (!Number.isInteger(t) || !v1 || !/^[0-9a-f]{64}$/.test(v1)) return { ok: false, reason: "malformed" };
  if (Math.abs(now - t) > toleranceSeconds) return { ok: false, reason: "stale" };
  const expected = Buffer.from(signPayload(secret, t, body), "hex");
  const given = Buffer.from(v1, "hex");
  return expected.length === given.length && timingSafeEqual(expected, given) ? { ok: true } : { ok: false, reason: "mismatch" };
}
