-- Requests and server errors per key over a window, for the usage breakdown.
-- SECURITY INVOKER: it runs as the caller, so RLS on request_logs and api_keys still decides
-- which rows are counted. A non-member gets an empty result, not someone else's numbers.
create function public.usage_by_key(p_workspace uuid, p_since timestamptz)
returns table (key_id uuid, name text, prefix text, requests bigint, errors bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    l.api_key_id,
    coalesce(k.name, 'Deleted key'),
    coalesce(k.prefix, ''),
    count(*),
    count(*) filter (where l.status >= 500)
  from public.request_logs l
  left join public.api_keys k on k.id = l.api_key_id
  where l.workspace_id = p_workspace and l.created_at >= p_since
  group by l.api_key_id, k.name, k.prefix
  order by count(*) desc
  limit 20
$$;
revoke execute on function public.usage_by_key(uuid, timestamptz) from public, anon;
grant execute on function public.usage_by_key(uuid, timestamptz) to authenticated;
