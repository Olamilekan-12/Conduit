-- The https-only constraint also needs to admit loopback so the built-in demo receiver works in local
-- development. This does not widen what the server will ever contact:
--   * the constraint only inspects the scheme, it was never the SSRF defence
--   * lib/webhooks/deliver.ts re-validates every target at send time (public host, public DNS,
--     no redirects) and refuses loopback outright when NODE_ENV=production
-- Note the same is true of rows inserted straight through the API: whatever is stored, a delivery to
-- a private address is refused when it is attempted.
alter table public.webhook_endpoints drop constraint webhook_endpoints_url_check;
alter table public.webhook_endpoints add constraint webhook_endpoints_url_check
  check (url ~ '^https://' or url ~ '^http://(localhost|127\.0\.0\.1)(:[0-9]+)?(/|$)');
