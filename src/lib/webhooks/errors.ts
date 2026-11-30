/** Turn a low-level fetch failure into a sentence a person can act on. Never leaks hostnames, IPs or stack traces. */
export function describeFetchError(e: unknown, timeoutMs = 5000): string {
  const err = e as { name?: string; code?: string; cause?: { code?: string } };
  const code = err?.cause?.code ?? err?.code ?? "";
  if (err?.name === "TimeoutError" || err?.name === "AbortError") return `Timed out after ${timeoutMs / 1000}s.`;
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") return "Could not resolve the host.";
  if (code === "ECONNREFUSED") return "The connection was refused.";
  if (code === "ECONNRESET" || code === "UND_ERR_SOCKET") return "The connection was closed unexpectedly.";
  if (/CERT|TLS|SSL|UNABLE_TO_VERIFY|DEPTH_ZERO|SELF_SIGNED/i.test(code)) return "The TLS certificate could not be verified.";
  return "Could not reach the endpoint.";
}
