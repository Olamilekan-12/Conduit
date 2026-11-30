/** 4, 6, or 0 for "not an IP". Pure, so this module is safe to bundle for the browser. */
export function isIP(value: string): 0 | 4 | 6 {
  const v = value.replace(/^\[|\]$/g, "");
  const m = v.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) return m.slice(1).every((o) => Number(o) <= 255) ? 4 : 0;
  if (v.includes(":") && /^[0-9a-f:.]+$/i.test(v)) {
    try {
      new URL(`http://[${v}]/`);
      return 6;
    } catch {
      return 0;
    }
  }
  return 0;
}

/** True for any address a webhook must never reach: loopback, private, link-local, metadata, multicast, reserved. */
export function isPrivateIp(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) return isPrivateV4(ip);
  if (v === 6) return isPrivateV6(ip);
  return true; // not an IP at all: refuse rather than guess
}

function isPrivateV4(ip: string): boolean {
  const [a, b, c] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    (a === 169 && b === 254) || // link-local, includes the 169.254.169.254 cloud metadata service
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224 // multicast and reserved
  );
}

function isPrivateV6(ip: string): boolean {
  const s = ip.toLowerCase();
  if (s === "::" || s === "::1") return true;
  // IPv4-mapped (::ffff:a.b.c.d or ::ffff:7f00:1): judge by the embedded v4 address
  const mapped = s.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateV4(mapped[1]);
  const hex = s.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hex) {
    const hi = parseInt(hex[1], 16);
    const lo = parseInt(hex[2], 16);
    return isPrivateV4(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
  }
  const first = parseInt(s.split(":")[0] || "0", 16);
  return (first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80 || (first & 0xff00) === 0xff00; // ULA, link-local, multicast
}

export type UrlCheck = { ok: true; url: URL } | { ok: false; reason: string };
const BLOCKED_SUFFIXES = [".localhost", ".local", ".internal", ".lan", ".home", ".corp", ".intranet"];

/**
 * Syntactic checks, no network. `allowLocal` exists for local development only: it lets
 * http://localhost through so the built-in demo receiver can be reached.
 */
export function validateWebhookUrl(raw: string, opts: { allowLocal?: boolean } = {}): UrlCheck {
  if (raw.length > 2048) return { ok: false, reason: "That URL is too long." };
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: "Enter a full URL, like https://example.com/hooks." };
  }

  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  const isLocal = host === "localhost" || host === "127.0.0.1" || host === "::1";
  if (opts.allowLocal && isLocal && (url.protocol === "http:" || url.protocol === "https:")) {
    return url.username || url.password ? { ok: false, reason: "Remove the username and password from the URL." } : { ok: true, url };
  }

  if (url.protocol !== "https:") return { ok: false, reason: "Webhook URLs must use https." };
  if (url.username || url.password) return { ok: false, reason: "Remove the username and password from the URL." };
  if (url.port && !["443", "8443"].includes(url.port)) return { ok: false, reason: "Use port 443 or 8443." };
  if (host === "localhost" || BLOCKED_SUFFIXES.some((s) => host.endsWith(s)) || !host.includes(".") && isIP(host) === 0) {
    return { ok: false, reason: "That host is not reachable from the public internet." };
  }
  if (isIP(host) !== 0 && isPrivateIp(host)) return { ok: false, reason: "That address is private. Webhooks can only reach public hosts." };
  return { ok: true, url };
}

export type Lookup = (host: string) => Promise<{ address: string }[]>;

/**
 * The check syntax cannot do: a perfectly valid public hostname can resolve to 169.254.169.254 or
 * 10.x. Resolve it and refuse if ANY answer is private. Fails closed on any resolution problem.
 * Residual risk, stated plainly: DNS can answer differently between this check and the connection
 * (rebinding). Closing that fully needs the socket pinned to the checked address.
 */
export async function resolvesToPublicOnly(host: string, lookup: Lookup): Promise<{ ok: true } | { ok: false; reason: string }> {
  const bare = host.replace(/^\[|\]$/g, "");
  if (isIP(bare) !== 0) return isPrivateIp(bare) ? { ok: false, reason: "That address is private." } : { ok: true };
  let answers: { address: string }[];
  try {
    answers = await lookup(bare);
  } catch {
    return { ok: false, reason: "Could not resolve the host." };
  }
  if (!answers.length) return { ok: false, reason: "Could not resolve the host." };
  if (answers.some((a) => isPrivateIp(a.address))) return { ok: false, reason: "The host resolves to a private address." };
  return { ok: true };
}
