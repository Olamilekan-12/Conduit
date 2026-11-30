-- Atomic per-key rate limiting for the demo API.
-- Counting rows in request_logs was racy: logs are written after the response, so a fast burst could
-- read a stale count and exceed the limit. A single INSERT ... ON CONFLICT DO UPDATE increments and
-- returns the count in one atomic step, so concurrent requests cannot both read the same value.
-- Fixed one-minute windows: simple and cheap, with the usual caveat that a burst straddling a window
-- boundary can briefly see up to twice the limit.
create table public.api_rate_limits (
  key_id uuid not null references public.api_keys (id) on delete cascade,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (key_id, window_start)
);

-- Service role only: RLS on, no policies, no grants.
alter table public.api_rate_limits enable row level security;
revoke all on public.api_rate_limits from anon, authenticated;

create function public.hit_rate_limit(p_key uuid)
-- Output columns are named so they cannot collide with the table's own (a collision is error 42702).
returns table (hit_count integer, window_at timestamptz)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  w timestamptz := date_trunc('minute', now());
begin
  -- Housekeeping without a cron job: about one call in fifty clears windows older than an hour.
  if random() < 0.02 then
    delete from public.api_rate_limits where api_rate_limits.window_start < now() - interval '1 hour';
  end if;

  return query
    insert into public.api_rate_limits as r (key_id, window_start, hits)
    values (p_key, w, 1)
    on conflict on constraint api_rate_limits_pkey do update set hits = r.hits + 1
    returning r.hits, r.window_start;
end;
$$;
revoke execute on function public.hit_rate_limit(uuid) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(uuid) to service_role;
