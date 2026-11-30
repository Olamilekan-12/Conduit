-- Conduit initial schema.
-- Security model: every table has RLS. Reads are scoped to workspace members, writes to
-- owner/admin. Machine-written tables (logs, deliveries) have no client write policies at all:
-- they are written server-side with the secret key. Sensitive columns are excluded by
-- column-level grants, not by hoping the client does not select them.

-- ───────────────────────── workspaces ─────────────────────────
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  name text not null check (char_length(name) between 2 and 60),
  plan text not null default 'free' check (plan in ('free', 'pro', 'team')),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index workspaces_created_by_idx on public.workspaces (created_by);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'member', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index workspace_members_user_idx on public.workspace_members (user_id);

-- ───────────────────────── api keys ─────────────────────────
-- The plaintext secret is shown once at creation and never stored. We keep a sha256 hash
-- for verification and a short prefix so people can recognise a key in a list.
create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  environment text not null check (environment in ('live', 'test')),
  prefix text not null,
  key_hash text not null unique,
  scopes text[] not null default '{}',
  created_by uuid not null default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz
);
create index api_keys_workspace_idx on public.api_keys (workspace_id, created_at desc);

-- ───────────────────────── request logs ─────────────────────────
create table public.request_logs (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  api_key_id uuid references public.api_keys (id) on delete set null,
  method text not null check (method in ('GET', 'POST', 'PUT', 'PATCH', 'DELETE')),
  path text not null,
  status integer not null check (status between 100 and 599),
  latency_ms integer not null check (latency_ms >= 0),
  ip text,
  user_agent text,
  request_headers jsonb not null default '{}',
  request_body text,
  response_body text,
  created_at timestamptz not null default now()
);
create index request_logs_workspace_time_idx on public.request_logs (workspace_id, created_at desc);
create index request_logs_workspace_status_idx on public.request_logs (workspace_id, status, created_at desc);
create index request_logs_key_idx on public.request_logs (api_key_id);

-- ───────────────────────── webhooks ─────────────────────────
create table public.webhook_endpoints (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  url text not null check (url ~ '^https://'),
  description text,
  events text[] not null default '{}',
  enabled boolean not null default true,
  secret text not null,
  secret_last4 text not null,
  created_at timestamptz not null default now()
);
create index webhook_endpoints_workspace_idx on public.webhook_endpoints (workspace_id);

create table public.webhook_deliveries (
  id uuid primary key default gen_random_uuid(),
  endpoint_id uuid not null references public.webhook_endpoints (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  event_type text not null,
  payload jsonb not null,
  status_code integer,
  response_ms integer,
  attempt integer not null default 1,
  error text,
  created_at timestamptz not null default now()
);
create index webhook_deliveries_endpoint_idx on public.webhook_deliveries (endpoint_id, created_at desc);
create index webhook_deliveries_workspace_idx on public.webhook_deliveries (workspace_id, created_at desc);

-- ───────────────────────── usage rollup ─────────────────────────
create table public.usage_daily (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  day date not null,
  requests integer not null default 0,
  errors integer not null default 0,
  p50_ms integer not null default 0,
  p95_ms integer not null default 0,
  primary key (workspace_id, day)
);

-- ───────────────────────── row level security ─────────────────────────
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.api_keys enable row level security;
alter table public.request_logs enable row level security;
alter table public.webhook_endpoints enable row level security;
alter table public.webhook_deliveries enable row level security;
alter table public.usage_daily enable row level security;

-- workspaces
create policy "members read their workspaces" on public.workspaces for select to authenticated
  using (
    created_by = (select auth.uid())
    or id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()))
  );
create policy "anyone signed in can create a workspace they own" on public.workspaces for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy "admins update workspace" on public.workspaces for update to authenticated
  using (id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role in ('owner', 'admin')))
  with check (id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role in ('owner', 'admin')));
create policy "owners delete workspace" on public.workspaces for delete to authenticated
  using (id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role = 'owner'));

-- members: each user sees only their own rows. That keeps this table's SELECT policy free of
-- self-reference, so the other policies can safely subquery it without recursion.
create policy "read own memberships" on public.workspace_members for select to authenticated
  using (user_id = (select auth.uid()));
create policy "creator bootstraps themselves as owner, owners add people" on public.workspace_members for insert to authenticated
  with check (
    (
      user_id = (select auth.uid()) and role = 'owner'
      and exists (select 1 from public.workspaces w where w.id = workspace_id and w.created_by = (select auth.uid()))
    )
    or workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role = 'owner')
  );
create policy "owners change roles" on public.workspace_members for update to authenticated
  using (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role = 'owner'))
  with check (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role = 'owner'));
create policy "owners remove people" on public.workspace_members for delete to authenticated
  using (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role = 'owner'));

-- api keys: no delete policy on purpose. Keys are revoked, never erased, so logs keep their history.
create policy "members read keys" on public.api_keys for select to authenticated
  using (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid())));
create policy "admins create keys" on public.api_keys for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role in ('owner', 'admin'))
  );
create policy "admins update keys" on public.api_keys for update to authenticated
  using (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role in ('owner', 'admin')))
  with check (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role in ('owner', 'admin')));

-- read-only for clients
create policy "members read logs" on public.request_logs for select to authenticated
  using (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid())));
create policy "members read deliveries" on public.webhook_deliveries for select to authenticated
  using (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid())));
create policy "members read usage" on public.usage_daily for select to authenticated
  using (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid())));

-- webhook endpoints
create policy "members read endpoints" on public.webhook_endpoints for select to authenticated
  using (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid())));
create policy "admins create endpoints" on public.webhook_endpoints for insert to authenticated
  with check (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role in ('owner', 'admin')));
create policy "admins update endpoints" on public.webhook_endpoints for update to authenticated
  using (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role in ('owner', 'admin')))
  with check (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role in ('owner', 'admin')));
create policy "admins delete endpoints" on public.webhook_endpoints for delete to authenticated
  using (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role in ('owner', 'admin')));

-- ───────────────────────── privileges ─────────────────────────
-- RLS decides which rows; grants decide which tables and columns are reachable at all.
revoke all on public.workspaces, public.workspace_members, public.api_keys, public.request_logs,
  public.webhook_endpoints, public.webhook_deliveries, public.usage_daily from anon, authenticated;

grant select, insert, update, delete on public.workspaces to authenticated;
grant select, insert, update, delete on public.workspace_members to authenticated;
grant select on public.request_logs, public.webhook_deliveries, public.usage_daily to authenticated;
grant delete on public.webhook_endpoints to authenticated;

-- api_keys: key_hash is writable on insert but never selectable.
grant select (id, workspace_id, name, environment, prefix, scopes, created_by, created_at, last_used_at, expires_at, revoked_at)
  on public.api_keys to authenticated;
grant insert (workspace_id, name, environment, prefix, key_hash, scopes, expires_at) on public.api_keys to authenticated;
grant update (name, scopes, expires_at, revoked_at) on public.api_keys to authenticated;

-- webhook_endpoints: the signing secret is write-only from the browser.
grant select (id, workspace_id, url, description, events, enabled, secret_last4, created_at)
  on public.webhook_endpoints to authenticated;
grant insert (workspace_id, url, description, events, enabled, secret, secret_last4) on public.webhook_endpoints to authenticated;
grant update (url, description, events, enabled) on public.webhook_endpoints to authenticated;

-- ───────────────────────── create_workspace() ─────────────────────────
-- SECURITY INVOKER on purpose: both inserts pass through the policies above, so this function
-- grants nothing a client could not already do. It only makes the two steps atomic.
create function public.create_workspace(p_name text, p_slug text)
returns public.workspaces
language plpgsql
security invoker
set search_path = ''
as $$
declare
  ws public.workspaces;
begin
  insert into public.workspaces (name, slug) values (p_name, p_slug) returning * into ws;
  insert into public.workspace_members (workspace_id, user_id, role) values (ws.id, (select auth.uid()), 'owner');
  return ws;
end;
$$;
revoke execute on function public.create_workspace(text, text) from public, anon;
grant execute on function public.create_workspace(text, text) to authenticated;

-- Live tail of request logs. Realtime applies the SELECT policy, so members only receive their own workspace.
alter publication supabase_realtime add table public.request_logs;
