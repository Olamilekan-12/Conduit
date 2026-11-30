import "server-only";
import { lookup } from "node:dns/promises";
import { describeFetchError } from "./errors";
import { signatureHeader } from "./sign";
import { resolvesToPublicOnly, validateWebhookUrl } from "./url";

export type DeliveryResult = { status_code: number | null; response_ms: number | null; error: string | null };
const TIMEOUT_MS = 5000;
// Development convenience only, so the built-in demo receiver on localhost can be reached.
const DEFAULT_ALLOW_LOCAL = process.env.NODE_ENV !== "production";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

/**
 * POST one signed event to an endpoint. Every guard fails closed and returns a result instead of
 * throwing, because a failed delivery is data we record, not an error we crash on.
 *   1. URL must pass syntactic checks (https, no credentials, public-looking host, sane port)
 *   2. The host must resolve only to public addresses
 *   3. No redirects are followed (a 302 to http://169.254.169.254 must not be obeyed)
 *   4. A hard 5s timeout, and the response body is discarded unread
 */
export async function deliver(args: { url: string; secret: string; deliveryId: string; event: string; body: string; allowLocal?: boolean }): Promise<DeliveryResult> {
  const allowLocal = args.allowLocal ?? DEFAULT_ALLOW_LOCAL;
  const check = validateWebhookUrl(args.url, { allowLocal });
  if (!check.ok) return { status_code: null, response_ms: null, error: check.reason };

  const host = check.url.hostname.replace(/^\[|\]$/g, "");
  if (!(allowLocal && LOCAL_HOSTS.has(host))) {
    const resolved = await resolvesToPublicOnly(host, (h) => lookup(h, { all: true }));
    if (!resolved.ok) return { status_code: null, response_ms: null, error: resolved.reason };
  }

  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);
  try {
    const res = await fetch(check.url, {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "content-type": "application/json",
        "user-agent": "Conduit-Webhooks/1.0",
        "conduit-signature": signatureHeader(args.secret, args.body),
        "conduit-event": args.event,
        "conduit-delivery": args.deliveryId,
      },
      body: args.body,
    });
    const ms = elapsed();
    await res.body?.cancel().catch(() => {});
    if (res.status >= 300 && res.status < 400) return { status_code: res.status, response_ms: ms, error: "The endpoint redirected. Redirects are not followed." };
    return { status_code: res.status, response_ms: ms, error: res.ok ? null : `The endpoint returned ${res.status}.` };
  } catch (e) {
    return { status_code: null, response_ms: elapsed(), error: describeFetchError(e, TIMEOUT_MS) };
  }
}
