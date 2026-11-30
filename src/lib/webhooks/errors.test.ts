import { describeFetchError } from "./errors";

describe("describeFetchError", () => {
  it.each([
    [{ name: "TimeoutError" }, "Timed out after 5s."],
    [{ name: "AbortError" }, "Timed out after 5s."],
    [{ cause: { code: "ENOTFOUND" } }, "Could not resolve the host."],
    [{ cause: { code: "ECONNREFUSED" } }, "The connection was refused."],
    [{ cause: { code: "ECONNRESET" } }, "The connection was closed unexpectedly."],
    [{ cause: { code: "UNABLE_TO_VERIFY_LEAF_SIGNATURE" } }, "The TLS certificate could not be verified."],
    [{ cause: { code: "DEPTH_ZERO_SELF_SIGNED_CERT" } }, "The TLS certificate could not be verified."],
    [new Error("boom at 10.0.0.5:443 internal stack"), "Could not reach the endpoint."],
    [undefined, "Could not reach the endpoint."],
  ])("maps %j", (input, expected) => {
    expect(describeFetchError(input)).toBe(expected);
  });
  it("never echoes internal details from the original error", () => {
    expect(describeFetchError(new Error("connect ECONNREFUSED 10.0.0.5:443"))).not.toMatch(/10\.0\.0\.5/);
  });
});
