"use client";

import { AlertIcon, CloseIcon, RotateIcon, SpinnerIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Modal } from "@/components/ui/modal";
import { timeAgo } from "@/lib/format";
import { prettyBody } from "@/lib/logs/format";
import type { WebhookDelivery, WebhookEndpoint } from "@/lib/supabase/types";
import { deliveryState, maskedSecret } from "@/lib/webhooks/health";
import { VERIFY_SNIPPET } from "@/lib/webhooks/verify-snippet";
import { useDeliveries, useReplay, useRotateSecret, useSendTest } from "./use-webhooks";

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-t border-line px-5 py-4">
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h3 className="text-xs font-medium uppercase tracking-[0.1em] text-fg-subtle">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function DeliveryItem({ d, canManage, replaying, onReplay }: { d: WebhookDelivery; canManage: boolean; replaying: boolean; onReplay: (id: string) => void }) {
  const ok = deliveryState(d) === "delivered";
  return (
    <li className="border-b border-line last:border-0">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 py-2.5 text-[13px] [&::-webkit-details-marker]:hidden">
          <span aria-hidden className="text-fg-subtle transition-transform group-open:rotate-90">›</span>
          <Badge tone={ok ? "ok" : "danger"}>{ok ? "Delivered" : "Failed"}</Badge>
          <span className="min-w-0 flex-1 truncate font-mono text-xs">{d.event_type}</span>
          <span className="shrink-0 font-mono text-xs text-fg-muted">{d.status_code ?? "no response"}</span>
          <time dateTime={d.created_at} suppressHydrationWarning className="hidden shrink-0 text-xs text-fg-subtle sm:block">
            {timeAgo(d.created_at)}
          </time>
        </summary>
        <div className="mb-3 ml-5 grid grid-cols-[minmax(0,1fr)] gap-3 text-[13px]">
          <dl className="grid grid-cols-[6rem_1fr] gap-y-1.5">
            <dt className="text-fg-subtle">Attempt</dt>
            <dd>{d.attempt}</dd>
            <dt className="text-fg-subtle">Response time</dt>
            <dd>{d.response_ms === null ? "Never connected" : `${d.response_ms.toLocaleString("en-US")} ms`}</dd>
            {d.error && (
              <>
                <dt className="text-fg-subtle">Reason</dt>
                <dd className="text-danger">{d.error}</dd>
              </>
            )}
          </dl>
          <pre className="max-h-48 overflow-auto rounded-control border border-line bg-bg p-3 font-mono text-xs leading-5 text-fg-muted">{prettyBody(JSON.stringify(d.payload))}</pre>
          {!ok && canManage && (
            <div>
              <Button size="sm" variant="secondary" disabled={replaying} onClick={() => onReplay(d.id)}>
                {replaying ? <SpinnerIcon /> : <RotateIcon className="size-4" />}
                Replay this event
              </Button>
            </div>
          )}
        </div>
      </details>
    </li>
  );
}

export function EndpointDrawer({ endpoint, workspaceId, canManage, onClose, onEdit, onDelete, onRotated }: { endpoint: WebhookEndpoint | undefined; workspaceId: string; canManage: boolean; onClose: () => void; onEdit: (e: WebhookEndpoint) => void; onDelete: (e: WebhookEndpoint) => void; onRotated: (r: { endpoint: WebhookEndpoint; secret: string }) => void }) {
  const deliveries = useDeliveries(endpoint?.id ?? null);
  const test = useSendTest(endpoint?.id ?? "none");
  const replay = useReplay(endpoint?.id ?? "none");
  const rotate = useRotateSecret(workspaceId);

  return (
    <Modal open={Boolean(endpoint)} onClose={onClose} label="Webhook endpoint" placement="right">
      {endpoint && (
        <div className="flex h-full flex-col">
          <header className="flex items-start gap-3 px-5 py-4">
            <div className="min-w-0 flex-1">
              <h2 className="break-all font-mono text-[13px]">{endpoint.url}</h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-fg-muted">
                <Badge tone={endpoint.enabled ? "ok" : "neutral"} dot={endpoint.enabled}>
                  {endpoint.enabled ? "Enabled" : "Paused"}
                </Badge>
                {endpoint.description}
              </div>
            </div>
            <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
              <CloseIcon />
            </Button>
          </header>

          {canManage && (
            <div className="flex flex-wrap gap-2 px-5 pb-4">
              <Button variant="primary" size="sm" disabled={test.isPending} onClick={() => test.mutate(endpoint.id)}>
                {test.isPending && <SpinnerIcon />}
                Send test event
              </Button>
              <Button size="sm" onClick={() => onEdit(endpoint)}>
                Edit
              </Button>
              <Button size="sm" variant="danger" onClick={() => onDelete(endpoint)}>
                Delete
              </Button>
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto">
            <Section
              title="Signing secret"
              action={
                canManage && (
                  <Button size="sm" variant="ghost" disabled={rotate.isPending} onClick={() => rotate.mutate(endpoint.id, { onSuccess: ({ secret }) => onRotated({ endpoint, secret }) })}>
                    {rotate.isPending ? <SpinnerIcon /> : <RotateIcon className="size-4" />}
                    Roll secret
                  </Button>
                )
              }
            >
              <p className="font-mono text-[13px] text-fg-muted">{maskedSecret(endpoint.secret_last4)}</p>
              <details className="group mt-3 text-[13px]">
                <summary className="inline-flex cursor-pointer select-none items-center gap-1.5 text-fg-subtle hover:text-fg [&::-webkit-details-marker]:hidden">
                  <span aria-hidden className="transition-transform group-open:rotate-90">›</span>
                  Verify signatures on your server
                </summary>
                <div className="mt-2">
                  <p className="mb-2 text-fg-muted">Every delivery carries a <code className="font-mono text-xs">Conduit-Signature</code> header. Check it before trusting the body.</p>
                  <pre className="max-h-56 overflow-auto rounded-control border border-line bg-bg p-3 font-mono text-xs leading-5 text-fg-muted">{VERIFY_SNIPPET}</pre>
                  <CopyButton text={VERIFY_SNIPPET} label="Copy snippet" className="-ml-2 mt-1" />
                </div>
              </details>
            </Section>

            <Section title="Subscribed events">
              <ul className="flex flex-wrap gap-1.5">
                {endpoint.events.map((e) => (
                  <li key={e}>
                    <Badge>{e}</Badge>
                  </li>
                ))}
              </ul>
            </Section>

            <Section title="Recent deliveries">
              {deliveries.isPending ? (
                <div className="grid gap-2" role="status" aria-label="Loading deliveries">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="skeleton h-9" />
                  ))}
                </div>
              ) : deliveries.isError ? (
                <div role="alert" className="flex items-center justify-between gap-3 rounded-control border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] text-danger">
                  <span className="flex items-center gap-2">
                    <AlertIcon className="size-4" />
                    Could not load deliveries.
                  </span>
                  <Button size="sm" variant="secondary" onClick={() => deliveries.refetch()}>
                    Retry
                  </Button>
                </div>
              ) : deliveries.data.length === 0 ? (
                <p className="py-6 text-center text-[13px] text-fg-subtle">No deliveries yet. {canManage ? "Send a test event to see one here." : ""}</p>
              ) : (
                <ul>
                  {deliveries.data.map((d) => (
                    <DeliveryItem key={d.id} d={d} canManage={canManage} replaying={replay.isPending && replay.variables === d.id} onReplay={(id) => replay.mutate(id)} />
                  ))}
                </ul>
              )}
            </Section>
          </div>
        </div>
      )}
    </Modal>
  );
}
