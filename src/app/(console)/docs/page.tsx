import type { Metadata } from "next";
import { headers } from "next/headers";
import { Concepts } from "@/components/docs/concepts";
import { DocsToc, type TocGroup } from "@/components/docs/docs-toc";
import { EndpointSection } from "@/components/docs/endpoint-section";
import { PageHeader } from "@/components/shell/page-header";
import { ENDPOINTS, GROUPS } from "@/config/api-spec";
import { route } from "@/lib/api/router";
import { codeSamples, stabilize } from "@/lib/docs/samples";

export const metadata: Metadata = { title: "Docs" };

export default async function DocsPage() {
  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  const origin = `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;

  // Examples come from the real router, so a documented response is one the API actually returns.
  const rendered = ENDPOINTS.map((e) => {
    const [p, q] = e.samplePath.split("?");
    const res = route({ method: e.method, segments: p.split("/").filter(Boolean), query: new URLSearchParams(q ?? ""), body: e.sampleBody ? JSON.stringify(e.sampleBody) : "" }, { keyId: "doc", workspaceId: "doc", environment: "test" });
    return { e, samples: codeSamples(e, origin), response: JSON.stringify(stabilize(res.body, e.method === "POST"), null, 2), status: res.status };
  });

  const toc: TocGroup[] = [
    { label: "Guides", items: [{ id: "authentication", label: "Authentication" }, { id: "scopes", label: "Scopes" }, { id: "errors", label: "Errors" }, { id: "rate-limits", label: "Rate limits" }, { id: "simulate", label: "Simulating failures" }] },
    ...GROUPS.map((g) => ({ label: g, items: ENDPOINTS.filter((e) => e.group === g).map((e) => ({ id: `e-${e.id}`, label: e.title, method: e.method })) })),
  ];

  return (
    <>
      <PageHeader title="Docs" description="The Conduit API reference. Every example here is generated from the running API, so it cannot go out of date." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12">
        <DocsToc groups={toc} />
        <div className="min-w-0">
          <Concepts origin={origin} />
          {GROUPS.map((g) => (
            <div key={g} className="border-t border-line pt-10">
              <h2 className="font-mono text-xs uppercase tracking-[0.12em] text-fg-subtle">{g}</h2>
              {rendered.filter((r) => r.e.group === g).map((r) => (
                <EndpointSection key={r.e.id} e={r.e} samples={r.samples} response={r.response} status={r.status} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
