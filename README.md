# Conduit

An API console for small teams: manage keys, watch live traffic, debug webhooks and test endpoints from one place.

Conduit is a portfolio project, built to show what owning a frontend product looks like: the interface, the data model underneath it, the security boundaries, and the tests that keep them honest. It has a real backend (Supabase), a real demo API that the console itself talks to, and every feature is connected to the others.

> Create a key, call the API from the tester, watch the request appear in the logs through a live tail, see it move the usage charts, and replay a failed webhook. One loop, no mock data in the UI.

## What it does

| Area | What you can do |
| --- | --- |
| **API keys** | Create scoped keys, shown once and stored only as a hash. Rotate, revoke, filter. Optimistic updates with rollback. |
| **Usage** | Custom SVG charts (no chart library) for requests, errors and latency, with period comparison. Date range lives in the URL. |
| **Request logs** | Virtualised grid, keyset pagination, URL-driven filters, a linkable detail drawer, copy as cURL, and a live tail over Realtime. |
| **Webhooks** | Signed deliveries (HMAC-SHA256), health per endpoint, delivery history, one-click replay, secret rotation, SSRF-safe sending. |
| **API tester** | Request builder with a hand-built JSON editor, cancel and timeout, response viewer, history, and saved requests shared across a workspace. |
| **Docs** | Reference generated from the running API, with code samples in cURL, JavaScript and Python and a "Try it" button. |

## Stack

Next.js 16 (App Router, React 19, React Compiler) · TypeScript · Tailwind CSS 4 · Supabase (Postgres, Auth, Realtime, RLS) · TanStack Query · Zustand · React Hook Form + Zod · Vitest + Testing Library. Motion is plain CSS keyframes, with reduced-motion respected globally.

No chart library, no editor library, no UI kit. The icons, logo and illustrations are drawn for this project.

## Running it

You need Node 24, pnpm, and a Supabase project (the free tier is enough).

```bash
pnpm install
cp .env.example .env.local        # fill in the three Supabase values, plus DEMO_PASSWORD
```

Apply the migrations in `supabase/migrations/` to your project, in order. With the Supabase CLI:

```bash
npx supabase@latest login
npx supabase@latest link --project-ref <your-ref>
npx supabase@latest db push
```

Then seed the demo workspaces and start the app:

```bash
pnpm db:seed
pnpm dev
```

Open http://localhost:3000 and use "Explore with the demo workspace".

### Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm start` | The usual Next.js scripts. |
| `pnpm typecheck` / `pnpm lint` | Type and lint checks. |
| `pnpm test` | Unit and component tests (Vitest). |
| `pnpm db:seed` | Rebuilds the demo user and three workspaces of realistic data. Idempotent. |
| `pnpm db:test-rls` | Signs in as real users (owner, viewer, outsider, anonymous) and attacks the live policies. |
| `pnpm api:check` | End-to-end check of the demo API against a running server, including 40 parallel requests. |

## How it is put together

State is kept in four deliberate places, and each kind of state lives in exactly one of them:

| Kind of state | Where it lives | Example |
| --- | --- | --- |
| Server data | TanStack Query, seeded by the server render | The keys list, with optimistic revoke |
| Shareable view state | The URL | Log filters, usage range, which drawer is open |
| Form state | React Hook Form with a Zod schema shared with the server | Create key, add endpoint |
| Ephemeral UI state | Local component state, plus a tiny Zustand store for shell UI | Command palette, mobile drawer |

```
src/
  app/                  Routes. (auth) and (console) are route groups; api/ holds the demo API and receiver.
  components/           By feature: keys, logs, usage, webhooks, tester, docs, charts, shell, ui.
  config/               Typed data that drives the UI: nav, scopes, events, API spec, examples.
  lib/                  Pure logic with tests: filters, router, signing, URL validation, math, formatters.
    supabase/           Browser, server and admin clients, the proxy, and types.
  stores/               Zustand stores (UI, toasts).
supabase/migrations/    Schema, RLS policies, functions. Replayable from scratch.
scripts/                Seeding and the live attack and end-to-end checks.
docs/DECISIONS.md       Why things are the way they are.
```

Pure logic is kept out of components on purpose. The API router, the URL and IP validator, the signing code, the filters, the windowing maths and the chart geometry are plain functions with their own tests.

## Security model

The database is the source of truth for who can do what; the interface only reflects it.

- **Row level security on every table.** Reads are scoped to workspace members, writes to owners and admins. Machine-written tables (request logs, webhook deliveries) have no client write policy at all.
- **Column-level grants** keep key hashes and webhook secrets unreadable from the browser, even through `select *`.
- **Secrets are shown once.** Keys and signing secrets are generated server-side, returned a single time, and only a hash or the last four characters are kept.
- **The secret key is used sparingly,** only after a server action proves the caller's role through their own RLS-bound client.
- **Webhook delivery is SSRF-hardened:** HTTPS only, no credentials in URLs, private and encoded IPs blocked, DNS resolved and checked, redirects never followed, a hard timeout.
- **Sessions are verified,** not trusted: the proxy and layouts use `getClaims()`, never the raw cookie.

`pnpm db:test-rls` attacks these boundaries as real signed-in users on every run.

## Testing

| Layer | Count | What it covers |
| --- | --- | --- |
| Unit and component | 298 | Pure logic, validators, the demo API router, charts, components, a live in-process webhook receiver. |
| Live database | 56 | Row level security and grants, tested as owner, viewer, outsider and anonymous. Keyset pagination integrity. |
| End to end API | 30 | Auth, scopes, validation, rate limiting (including 40 parallel requests), logging, and that no secret reaches a log row. |

Several tests are differential or generated from the product itself: the JSON error scanner is checked against `JSON.parse`, and the documentation tests send every documented example and error to the real router, so the docs cannot drift from the API.

## Known limits

Stated plainly, because they are real:

- **Webhook retries are manual.** Automatic retry with backoff needs a job queue, which this project does not have. Failed deliveries can be replayed with one click.
- **DNS rebinding is narrowed, not closed.** The target is resolved and checked just before connecting. Closing the gap completely means pinning the socket to the checked address.
- **Rate limiting uses fixed one-minute windows,** so a burst across a boundary can briefly see up to twice the limit.
- **Latency figures are request-weighted averages of daily percentiles.** True percentiles cannot be averaged, and the interface says so.
- **The demo receiver is public by design** so deliveries can be demonstrated without third-party services. It stores nothing.
- **There is no committed browser end-to-end suite yet.** The user journeys were exercised by hand in a real browser, and the layers below the UI are covered by the checks above, but nothing here would catch a UI regression in CI. Playwright is installed for exactly that and the suite is the next piece of work.
- **Leaked-password protection** is a Supabase dashboard setting and is off in the test project.

See [docs/DECISIONS.md](docs/DECISIONS.md) for the reasoning behind the larger choices.
