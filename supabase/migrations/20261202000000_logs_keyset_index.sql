-- Keyset pagination orders by (created_at desc, id desc). An index with exactly that order lets
-- Postgres walk it directly instead of sorting a window, and it supersedes the old two-column one.
create index request_logs_keyset_idx on public.request_logs (workspace_id, created_at desc, id desc);
drop index public.request_logs_workspace_time_idx;
