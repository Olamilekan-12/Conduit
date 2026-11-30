# Decisions

Short records of the choices that shaped Conduit, written so a reviewer can see the reasoning and the trade-offs, not only the result.

## 1. The database enforces permissions, the UI only mirrors them

**Decision.** Row level security on every table, plus column-level grants, with the UI hiding controls using the same rules.

**Why.** A hidden button is not a permission. The browser holds a key to the data API, so anything the database allows is allowed. Putting the rules in policies means a bug in a component cannot become a data leak.

**Trade-off.** Policies are harder to read and debug than application code. This is paid for with `pnpm db:test-rls`, which attacks the policies as real users. It found real bugs: a policy recursion, a viewer that could not be seen by owners, and a test that was passing only because of the recursion error.

**Lesson kept.** A denial test must assert the specific denial (`42501`), not just "an error happened", or it can pass for the wrong reason.

## 2. Small security-definer helpers, in a schema the API does not expose

**Decision.** Three tiny functions in a `private` schema (`is_workspace_member`, `is_workspace_owner`, `is_workspace_creator`) that return a boolean and check `auth.uid()` themselves.

**Why.** A policy on `workspace_members` that queries `workspace_members` recurses, and Postgres tracks that per table across commands. A security-definer helper breaks the loop.

**Trade-off.** Security-definer functions bypass RLS, which is risky in general. These are kept deliberately narrow: no data returned, `auth.uid()` checked inside, not callable by `anon`, not in an exposed schema.

## 3. Secrets are shown once and stored as hashes

**Decision.** API keys and webhook signing secrets are generated on the server, returned a single time in a dialog that cannot be dismissed by accident, and only a hash (keys) or the last four characters (secrets) are stored. A lost key is rotated, never recovered.

**Why.** If the database is read, there is nothing to steal. It also removes any temptation to show a full secret again later.

**Cost.** A real usability cost: the one-time dialog must never be lost. Two separate bugs (a close event clearing state during a dialog handoff, and a drawer stacking over the dialog) came close to losing a secret, and both have regression tests.

## 4. Keyset pagination for request logs

**Decision.** Page by `(created_at, id)` with a matching composite index, fetching one extra row to learn whether another page exists, with no `COUNT`.

**Why.** Offset pagination gets slower on every page and shifts rows between pages when new requests arrive, which is exactly what happens on a live log. Keyset cost stays flat and the cursor is stable.

**Detail.** The cursor keeps `created_at` as the raw string from Postgres, because round-tripping through a JavaScript `Date` drops microseconds and breaks ordering at page boundaries. A live test walks every page and asserts no duplicates and no gaps.

## 5. Virtualise with a hand-written fixed-height window

**Decision.** A small windowing function instead of a virtualisation library, and an ARIA grid that uses `aria-activedescendant`.

**Why.** Fixed row heights make the maths simple and testable. `aria-activedescendant` on a single focusable grid keeps keyboard navigation working when the active row has been unmounted, which roving tabindex cannot do.

**Measured.** 701 rows loaded, 26 in the DOM, constant across 14 pagination rounds.

## 6. Custom SVG charts, no chart library

**Decision.** Line, column, sparkline and ranked-bar charts written directly in SVG.

**Why.** The charts needed exact control over marks, keyboard scrubbing, live-region announcements and table fallbacks, and the data is simple. The geometry is pure functions with tests.

**Process.** The colour palette was run through a validator before use. The first pairing (blue and violet) failed colour-blind separation and was replaced. Two remaining warnings are covered by direct labels, legends and table views on every chart.

## 7. An atomic counter for rate limiting, and failing closed

**Decision.** A fixed-window counter updated with a single `INSERT ... ON CONFLICT DO UPDATE ... RETURNING`.

**Why.** The first version counted rows in `request_logs`, but logs are written after the response, so a fast burst read a stale count and exceeded the limit. It only passed tests by timing luck. The atomic version is correct under concurrency: 40 parallel requests give exactly 30 successes and 10 rejections.

**Second lesson.** The first atomic version had a SQL error and the handler defaulted to "allowed", so it silently stopped limiting. The handler now fails closed with a 503. A limiter that quietly stops limiting is worse than none.

## 8. SSRF defence for webhook delivery

**Decision.** Validate the URL, resolve DNS and refuse any private answer, never follow redirects, enforce a 5 second timeout, and re-validate at send time.

**Why.** The server fetches URLs that users supply. The database constraint only checks the scheme, so it cannot be the defence, and rows can be inserted straight through the API anyway. Validation therefore happens again at delivery, and the delivery engine is tested against a real server with production rules.

**Honest gap.** DNS rebinding is narrowed, not closed (see the README).

## 9. The tester calls a real demo API on the same origin

**Decision.** The API tester talks to Conduit's own `/api/v1`, not to arbitrary URLs.

**Why.** An open proxy would be a second SSRF surface right after hardening the first. A real API also lets the product form one loop: keys authenticate real requests, which appear in the logs and the usage charts.

## 10. Documentation generated from the running API

**Decision.** Examples are produced by calling the real router, and tests send every documented request and error to it.

**Why.** Hand-written docs drift. This test caught two real defects the moment it existed: sample ids that returned 404, and a `balance:read` scope the API required but the key form could not grant.

## 11. State has one home

**Decision.** Server data in TanStack Query, shareable state in the URL, forms in React Hook Form with a schema shared with the server, and only ephemeral shell state in Zustand.

**Why.** Most state bugs come from the same value living in two places. When a filter is in the URL, a link reproduces the view exactly, and the server can render the first page for it.
