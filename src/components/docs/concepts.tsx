import Link from "next/link";
import { Badge, statusTone } from "@/components/ui/badge";
import { COMMON_ERRORS } from "@/config/api-spec";
import { RESOURCES } from "@/config/scopes";
import { RATE_LIMIT } from "@/lib/api/handler-constants";

function Block({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`h-${id}`} className="scroll-mt-20 border-t border-line py-10 first:border-t-0 first:pt-0">
      <h2 id={`h-${id}`} className="text-2xl font-medium tracking-[-0.03em]">
        {title}
      </h2>
      <div className="mt-4 grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-4 text-[15px] leading-relaxed text-fg-muted">{children}</div>
    </section>
  );
}
const Code = ({ children }: { children: React.ReactNode }) => <code className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[13px] text-fg">{children}</code>;
const Pre = ({ children, label }: { children: string; label: string }) => (
  <pre tabIndex={0} aria-label={label} className="overflow-auto rounded-control border border-line bg-bg p-3 font-mono text-[13px] leading-5 text-fg-muted">
    {children}
  </pre>
);

export function Concepts({ origin }: { origin: string }) {
  return (
    <>
      <Block id="authentication" title="Authentication">
        <p>
          Send your API key as a bearer token. Create keys on the <Link className="text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg" href="/keys">API keys</Link> page. Live keys start with <Code>sk_live_</Code>, test keys with <Code>sk_test_</Code>, and both reach the same endpoints. The environment decides the <Code>livemode</Code> field you get back.
        </p>
        <Pre label="Authentication example">{`curl ${origin}/api/v1/ping \\\n  -H "Authorization: Bearer $API_KEY"`}</Pre>
        <p>Keep keys on the server. A key is shown once when you create it and only a hash is stored, so a lost key has to be rotated, not recovered.</p>
      </Block>

      <Block id="scopes" title="Scopes">
        <p>Every key carries scopes. Reading needs <Code>resource:read</Code> and anything that changes data needs <Code>resource:write</Code>. Write does not imply read, so a key that can create charges cannot list them unless you also grant that.</p>
        <ul className="grid gap-1 sm:grid-cols-2">
          {RESOURCES.map((r) => (
            <li key={r.id} className="rounded-control border border-line px-3 py-2">
              <p className="font-mono text-[13px] text-fg">{r.id}:read · {r.id}:write</p>
              <p className="text-[13px] text-fg-subtle">{r.hint}</p>
            </li>
          ))}
        </ul>
      </Block>

      <Block id="errors" title="Errors">
        <p>
          Failures use the HTTP status and a JSON body with a stable <Code>code</Code> you can branch on and a <Code>message</Code> meant for people. Validation errors add <Code>field</Code>.
        </p>
        <Pre label="Error shape">{`{\n  "error": {\n    "code": "invalid_request",\n    "message": "amount must be an integer between 50 and 99999999 (minor units).",\n    "field": "amount"\n  }\n}`}</Pre>
        <p>These can come from any authenticated endpoint:</p>
        <ul className="divide-y divide-line rounded-control border border-line">
          {COMMON_ERRORS.map((x) => (
            <li key={x.code} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3 py-2.5 text-[13px]">
              <Badge tone={statusTone(x.status)}>{x.status}</Badge>
              <code className="font-mono text-xs text-fg">{x.code}</code>
              <span className="text-fg-muted">{x.when}</span>
            </li>
          ))}
        </ul>
      </Block>

      <Block id="rate-limits" title="Rate limits">
        <p>
          Each key may make {RATE_LIMIT} requests per clock minute. The window resets on the minute, so a burst across a boundary can briefly reach twice that. Every response says where you stand:
        </p>
        <dl className="divide-y divide-line rounded-control border border-line font-mono text-[13px]">
          {[["x-ratelimit-limit", `${RATE_LIMIT}, the allowance per minute`], ["x-ratelimit-remaining", "requests left in this window"], ["x-ratelimit-reset", "seconds until the window resets"], ["retry-after", "on a 429 only: seconds to wait"]].map(([k, v]) => (
            <div key={k} className="grid gap-1 px-3 py-2 sm:grid-cols-[14rem_1fr]">
              <dt className="text-fg">{k}</dt>
              <dd className="font-sans text-fg-muted">{v}</dd>
            </div>
          ))}
        </dl>
      </Block>

      <Block id="simulate" title="Simulating failures">
        <p>
          Rehearse your error handling without breaking anything. Add <Code>?simulate=503</Code> to force any 4xx or 5xx status, and <Code>?delay=1500</Code> to hold the response for up to 3000 ms. Simulated errors carry a <Code>simulated_*</Code> code so nobody mistakes them for a real outage.
        </p>
        <Pre label="Simulation example">{`curl "${origin}/api/v1/balance?simulate=503&delay=1200" \\\n  -H "Authorization: Bearer $API_KEY"`}</Pre>
      </Block>
    </>
  );
}
