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
  -- nullable: set null when the creator's account is deleted, the key itself outlives them
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz
);
create index api_keys_workspace_idx on public.api_keys (workspace_id, created_at desc);
create index api_keys_created_by_idx on public.api_keys (created_by);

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

-- ───────────────────────── private helper ─────────────────────────
-- The members INSERT policy must ask "did this user create that workspace?". Querying
-- public.workspaces from a workspace_members policy closes a loop (workspaces' SELECT policy reads
-- workspace_members) and Postgres rejects it as infinite recursion. This SECURITY DEFINER helper
-- breaks the loop. It lives in a schema the Data API does not expose, returns only a boolean,
-- checks auth.uid() itself, and is not executable by anon.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create function private.is_workspace_creator(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspaces w where w.id = ws and w.created_by = (select auth.uid())
  );
$$;
revoke execute on function private.is_workspace_creator(uuid) from public, anon;
grant execute on function private.is_workspace_creator(uuid) to authenticated;

-- Same loop, one level closer: any policy on workspace_members that subqueries workspace_members
-- is also recursive. Role checks for member management therefore go through this helper.
create function private.is_workspace_owner(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.user_id = (select auth.uid()) and m.role = 'owner'
  );
$$;
revoke execute on function private.is_workspace_owner(uuid) from public, anon;
grant execute on function private.is_workspace_owner(uuid) to authenticated;

-- Members must be able to see their teammates (a team page needs it, and UPDATE/DELETE need the
-- target row to be visible). Again via a helper, never a self-referencing policy.
create function private.is_workspace_member(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.user_id = (select auth.uid())
  );
$$;
revoke execute on function private.is_workspace_member(uuid) from public, anon;
grant execute on function private.is_workspace_member(uuid) to authenticated;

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

-- members: you see everyone in the workspaces you belong to, nobody else.
create policy "read teammates" on public.workspace_members for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));
create policy "creator bootstraps themselves as owner, owners add people" on public.workspace_members for insert to authenticated
  with check (
    (user_id = (select auth.uid()) and role = 'owner' and (select private.is_workspace_creator(workspace_id)))
    or (select private.is_workspace_owner(workspace_id))
  );
create policy "owners change roles" on public.workspace_members for update to authenticated
  using ((select private.is_workspace_owner(workspace_id)))
  with check ((select private.is_workspace_owner(workspace_id)));
create policy "owners remove people" on public.workspace_members for delete to authenticated
  using ((select private.is_workspace_owner(workspace_id)));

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
