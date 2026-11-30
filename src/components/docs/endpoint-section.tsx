import Link from "next/link";
import { Highlighted } from "@/components/tester/json-editor";
import { Badge, statusTone } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import type { Endpoint, Param } from "@/config/api-spec";
import type { Samples } from "@/lib/docs/samples";
import { tryUrl } from "@/lib/tester/request";
import { cn } from "@/lib/utils";
import { CodeTabs } from "./code-tabs";

const methodColor = { GET: "text-info", POST: "text-ok", PUT: "text-warn", PATCH: "text-warn", DELETE: "text-danger" } as const;

function ParamTable({ title, params }: { title: string; params: Param[] }) {
  return (
    <div>
      <h4 className="mb-2 text-xs font-medium uppercase tracking-[0.1em] text-fg-subtle">{title}</h4>
      <dl className="divide-y divide-line rounded-control border border-line">
        {params.map((p) => (
          <div key={p.name} className="grid gap-1 px-3 py-2.5 sm:grid-cols-[11rem_1fr] sm:gap-4">
            <dt className="flex flex-wrap items-baseline gap-2">
              <code className="font-mono text-[13px]">{p.name}</code>
              <span className="font-mono text-xs text-fg-subtle">{p.type}</span>
              {p.required && <span className="text-[11px] text-warn">required</span>}
            </dt>
            <dd className="text-[13px] text-fg-muted">{p.description}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function EndpointSection({ e, samples, response, status }: { e: Endpoint; samples: Samples; response: string; status: number }) {
  return (
    <section id={`e-${e.id}`} aria-labelledby={`h-${e.id}`} className="scroll-mt-20 border-t border-line py-10 first:border-t-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <code className="font-mono text-sm">
          <span className={cn("font-medium", methodColor[e.method])}>{e.method}</span> <span className="text-fg">/v1{e.path}</span>
        </code>
        {e.scope ? <Badge tone="signal">{e.scope}</Badge> : <Badge>any valid key</Badge>}
      </div>
      <h3 id={`h-${e.id}`} className="mt-3 text-xl font-medium tracking-[-0.02em]">
        {e.title}
      </h3>
      <p className="mt-2 max-w-2xl text-[15px] text-fg-muted">{e.summary}</p>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6">
        {e.query && <ParamTable title="Query parameters" params={e.query} />}
        {e.body && <ParamTable title="Body parameters (JSON)" params={e.body} />}

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <h4 className="text-xs font-medium uppercase tracking-[0.1em] text-fg-subtle">Request</h4>
            <Link href={tryUrl({ method: e.method, path: e.samplePath, body: e.sampleBody ? JSON.stringify(e.sampleBody, null, 2) : "" })} className={buttonStyles({ variant: "secondary", size: "sm" })}>
              Try it in the tester
            </Link>
          </div>
          <CodeTabs samples={samples} />
        </div>

        <div>
          <div className="mb-2 flex items-center gap-2">
            <h4 className="text-xs font-medium uppercase tracking-[0.1em] text-fg-subtle">Response</h4>
            <Badge tone={statusTone(status)}>{status}</Badge>
          </div>
          <pre tabIndex={0} aria-label="Example response" className="max-h-72 overflow-auto rounded-control border border-line bg-bg p-3 font-mono text-[13px] leading-5 text-fg-muted">
            <Highlighted text={response} />
          </pre>
        </div>

        {e.errors.length > 0 && (
          <div>
            <h4 className="mb-2 text-xs font-medium uppercase tracking-[0.1em] text-fg-subtle">Errors specific to this endpoint</h4>
            <ul className="divide-y divide-line rounded-control border border-line">
              {e.errors.map((x, i) => (
                <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3 py-2.5 text-[13px]">
                  <Badge tone={statusTone(x.status)}>{x.status}</Badge>
                  <code className="font-mono text-xs">{x.code}</code>
                  <span className="text-fg-muted">{x.when}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
