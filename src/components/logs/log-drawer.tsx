"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertIcon, ChevronIcon, CloseIcon } from "@/components/icons";
import { Badge, statusTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Modal } from "@/components/ui/modal";
import { fullTime, prettyBody, toCurl } from "@/lib/logs/format";
import { createClient } from "@/lib/supabase/client";
import type { LogRow, RequestLog } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-t border-line px-5 py-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-xs font-medium uppercase tracking-[0.1em] text-fg-subtle">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function Code({ text, empty }: { text: string; empty: string }) {
  if (!text) return <p className="text-[13px] text-fg-subtle">{empty}</p>;
  // Bodies are untrusted: React text nodes only, never innerHTML.
  return <pre className="max-h-64 overflow-auto rounded-control border border-line bg-bg p-3 font-mono text-xs leading-5 text-fg-muted">{text}</pre>;
}

function Body({ summary, detail, loading, keyName, canPrev, canNext, onNavigate, onClose }: { summary: LogRow; detail: RequestLog | null | undefined; loading: boolean; keyName: string; canPrev: boolean; canNext: boolean; onNavigate: (d: -1 | 1) => void; onClose: () => void }) {
  const headers = detail?.request_headers && typeof detail.request_headers === "object" && !Array.isArray(detail.request_headers) ? Object.entries(detail.request_headers) : [];
  const failed = summary.status >= 500;

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-start gap-3 px-5 py-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-medium">{summary.method}</span>
            <Badge tone={statusTone(summary.status)}>{summary.status}</Badge>
            <span className="font-mono text-xs text-fg-subtle">{summary.latency_ms.toLocaleString("en-US")} ms</span>
          </div>
          <h2 className="mt-1.5 break-all font-mono text-[13px] text-fg">{summary.path}</h2>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button variant="ghost" size="icon" aria-label="Newer request" disabled={!canPrev} onClick={() => onNavigate(-1)}>
            <ChevronIcon className="-rotate-90" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Older request" disabled={!canNext} onClick={() => onNavigate(1)}>
            <ChevronIcon className="rotate-90" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Close details" onClick={onClose}>
            <CloseIcon />
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {failed && (
          <div className="mx-5 mb-4 flex items-start gap-2.5 rounded-control border border-danger/30 bg-danger/10 px-3 py-2.5 text-[13px] text-danger">
            <AlertIcon className="mt-px size-4 shrink-0" />
            <p>Server error. The request reached the API and the API failed to answer it.</p>
          </div>
        )}

        <Section title="Overview">
          <dl className="grid grid-cols-[6.5rem_1fr] gap-y-2 text-[13px]">
            <dt className="text-fg-subtle">Time</dt>
            <dd>{fullTime(summary.created_at)}</dd>
            <dt className="text-fg-subtle">Key</dt>
            <dd>{keyName}</dd>
            <dt className="text-fg-subtle">IP address</dt>
            <dd className="font-mono text-xs">{detail?.ip ?? (loading ? "…" : "Unknown")}</dd>
            <dt className="text-fg-subtle">User agent</dt>
            <dd className="break-words font-mono text-xs">{detail?.user_agent ?? (loading ? "…" : "Unknown")}</dd>
            <dt className="text-fg-subtle">Request ID</dt>
            <dd className="font-mono text-xs">{String(headers.find(([k]) => k === "x-request-id")?.[1] ?? "None")}</dd>
          </dl>
        </Section>

        <Section title="Request headers">
          {headers.length ? (
            <dl className="grid grid-cols-[minmax(0,10rem)_1fr] gap-x-3 gap-y-1.5 font-mono text-xs">
              {headers.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="truncate text-fg-subtle" title={k}>{k}</dt>
                  <dd className="break-all text-fg-muted">{String(v)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-[13px] text-fg-subtle">{loading ? "Loading…" : "No headers recorded."}</p>
          )}
        </Section>

        <Section title="Request body" action={detail?.request_body ? <CopyButton text={detail.request_body} label="Copy" /> : undefined}>
          <Code text={prettyBody(detail?.request_body ?? null)} empty={loading ? "Loading…" : "This request had no body."} />
        </Section>

        <Section title="Response body" action={detail?.response_body ? <CopyButton text={detail.response_body} label="Copy" /> : undefined}>
          <Code text={prettyBody(detail?.response_body ?? null)} empty={loading ? "Loading…" : "No response body was captured."} />
        </Section>
      </div>

      {detail && (
        <footer className="border-t border-line px-5 py-3">
          <CopyButton text={toCurl(detail)} label="Copy as cURL" className={cn("-ml-2")} />
        </footer>
      )}
    </div>
  );
}

export function LogDrawer({ id, row, keyName, canPrev, canNext, onNavigate, onClose }: { id: number | null; row: LogRow | undefined; keyName: string; canPrev: boolean; canNext: boolean; onNavigate: (d: -1 | 1) => void; onClose: () => void }) {
  // Heavy columns (headers, bodies) load only when a row is opened.
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["log", id],
    enabled: id !== null,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await createClient().from("request_logs").select("*").eq("id", id!).maybeSingle();
      if (error) throw error;
      return data as RequestLog | null;
    },
  });

  return (
    <Modal open={id !== null && Boolean(row)} onClose={onClose} label="Request details" placement="right">
      {row && (
        <>
          <Body summary={row} detail={data} loading={isPending} keyName={keyName} canPrev={canPrev} canNext={canNext} onNavigate={onNavigate} onClose={onClose} />
          {isError && (
            <div role="alert" className="absolute inset-x-5 bottom-16 flex items-center justify-between gap-3 rounded-control border border-danger/30 bg-surface px-3 py-2 text-[13px] text-danger">
              Could not load the full request.
              <Button size="sm" variant="secondary" onClick={() => refetch()}>
                Retry
              </Button>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
