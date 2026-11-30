-- A saved path must be a plain path: "/" alone, or "/" then a first character that is not a slash,
-- backslash or whitespace, then anything without backslashes or whitespace. The app already enforces this (resolvePath); the database now does too,
-- so a request inserted straight through the API cannot smuggle in "//host" or "/\host" forms.
alter table public.saved_requests drop constraint saved_requests_path_check;
alter table public.saved_requests add constraint saved_requests_path_check
  check (path ~ '^/([^/\\[:space:]][^\\[:space:]]*)?$' and char_length(path) <= 1024);
