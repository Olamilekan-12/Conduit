-- Requests a team saves from the API tester, shared across a workspace.
-- Authorization headers and cookies are stripped before saving (see the server action), so a saved
-- request never carries a credential. Any member except viewers can save; you edit your own, and
-- owners and admins can tidy up anyone's.
create table public.saved_requests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  method text not null check (method in ('GET', 'POST', 'PUT', 'PATCH', 'DELETE')),
  path text not null check (path like '/%' and char_length(path) <= 1024),
  headers jsonb not null default '[]',
  body text check (char_length(body) <= 20000),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index saved_requests_workspace_idx on public.saved_requests (workspace_id, created_at desc, id);
create index saved_requests_created_by_idx on public.saved_requests (created_by);

alter table public.saved_requests enable row level security;

create policy "members read saved requests" on public.saved_requests for select to authenticated
  using (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid())));

create policy "non-viewers save requests as themselves" on public.saved_requests for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role in ('owner', 'admin', 'member'))
  );

create policy "authors and admins edit saved requests" on public.saved_requests for update to authenticated
  using (created_by = (select auth.uid()) or workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role in ('owner', 'admin')))
  with check (created_by = (select auth.uid()) or workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role in ('owner', 'admin')));

create policy "authors and admins delete saved requests" on public.saved_requests for delete to authenticated
  using (created_by = (select auth.uid()) or workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid()) and role in ('owner', 'admin')));

revoke all on public.saved_requests from anon, authenticated;
grant select, delete on public.saved_requests to authenticated;
grant insert (workspace_id, name, method, path, headers, body) on public.saved_requests to authenticated;
grant update (name, method, path, headers, body) on public.saved_requests to authenticated;
