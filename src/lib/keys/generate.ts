import { createHash, randomBytes } from "node:crypto";

export type KeyEnvironment = "live" | "test";

export const hashKey = (secret: string) => createHash("sha256").update(secret).digest("hex");

/** 192 bits of entropy. The secret is returned once; only `hash` and `prefix` are ever stored. */
export function generateKey(environment: KeyEnvironment) {
  const secret = `sk_${environment}_${randomBytes(24).toString("base64url")}`;
  return { secret, prefix: secret.slice(0, 12), hash: hashKey(secret) };
}
