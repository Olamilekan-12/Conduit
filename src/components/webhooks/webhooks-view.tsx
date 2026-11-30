"use client";

import { useState } from "react";
import { PlusIcon } from "@/components/icons";
import { SecretReveal } from "@/components/keys/secret-reveal";
import { EmptyState } from "@/components/shell/empty-state";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { WebhookEndpoint } from "@/lib/supabase/types";
import { useUrlParams } from "@/lib/use-url-params";
import { endpointHealth, groupByEndpoint } from "@/lib/webhooks/health";
import { EndpointCard } from "./endpoint-card";
import { EndpointDialog } from "./endpoint-dialog";
import { EndpointDrawer } from "./endpoint-drawer";
import { useDeleteEndpoint, useEndpoints, useToggleEndpoint } from "./use-webhooks";

type Overlay = { kind: "edit"; endpoint: WebhookEndpoint } | { kind: "delete"; endpoint: WebhookEndpoint } | { kind: "reveal"; host: string; secret: string; rotated: boolean; thenOpen?: string } | null;
const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

export function WebhooksView({ workspaceId, canManage, initialEndpoints, recent }: { workspaceId: string; canManage: boolean; initialEndpoints: WebhookEndpoint[]; recent: { endpoint_id: string; status_code: number | null }[] }) {
  const { data: endpoints } = useEndpoints(workspaceId, initialEndpoints);
  const toggle = useToggleEndpoint(workspaceId);
  const remove = useDeleteEndpoint(workspaceId);
  const { params, setParams } = useUrlParams();
  const [overlay, setOverlay] = useState<Overlay>(null);

  const createOpen = params.get("new") === "1" && canManage;
  const selectedId = params.get("endpoint");
  const selected = endpoints.find((e) => e.id === selectedId);
  const byEndpoint = groupByEndpoint(recent);

  return (
    <>
      <PageHeader
        title="Webhooks"
        description="Endpoints that receive signed events, with every delivery recorded and replayable."
        actions={
          <Button variant="primary" disabled={!canManage} title={canManage ? undefined : "Only owners and admins can add endpoints"} onClick={() => setParams({ new: "1" })}>
            <PlusIcon className="size-4" />
            Add endpoint
          </Button>
        }
      />

      {!canManage && <p className="mb-4 rounded-control border border-line bg-surface px-3 py-2 text-[13px] text-fg-muted">You have read-only access in this workspace. Ask an owner or admin to change endpoints.</p>}

      {endpoints.length === 0 ? (
        <EmptyState title="No endpoints registered" body="Add an endpoint to start receiving events. The built-in demo receiver lets you try the whole flow without any setup." action={canManage && <Button variant="primary" onClick={() => setParams({ new: "1" })}>Add your first endpoint</Button>} />
      ) : (
        <ul className="grid gap-3">
          {endpoints.map((e) => (
            <EndpointCard key={e.id} endpoint={e} health={endpointHealth(byEndpoint.get(e.id) ?? [])} canManage={canManage} onOpen={() => setParams({ endpoint: e.id })} onToggle={(enabled) => toggle.mutate({ id: e.id, enabled })} />
          ))}
        </ul>
      )}

      <EndpointDialog
        open={createOpen || overlay?.kind === "edit"}
        workspaceId={workspaceId}
        editing={overlay?.kind === "edit" ? overlay.endpoint : undefined}
        onClose={() => {
          setParams({ new: null });
          setOverlay(null);
        }}
        onCreated={({ endpoint, secret }) => {
          // The one-time secret comes first. Opening the drawer now would stack it over the secret, so
          // it opens after the person confirms they have saved it.
          setParams({ new: null });
          setOverlay({ kind: "reveal", host: hostOf(endpoint.url), secret, rotated: false, thenOpen: endpoint.id });
        }}
      />

      <EndpointDrawer
        endpoint={selected}
        workspaceId={workspaceId}
        canManage={canManage}
        onClose={() => setParams({ endpoint: null })}
        onEdit={(endpoint) => setOverlay({ kind: "edit", endpoint })}
        onDelete={(endpoint) => setOverlay({ kind: "delete", endpoint })}
        onRotated={({ endpoint, secret }) => setOverlay({ kind: "reveal", host: hostOf(endpoint.url), secret, rotated: true })}
      />

      <SecretReveal
        open={overlay?.kind === "reveal"}
        noun="Signing secret"
        name={overlay?.kind === "reveal" ? overlay.host : ""}
        secret={overlay?.kind === "reveal" ? overlay.secret : ""}
        rotated={overlay?.kind === "reveal" && overlay.rotated}
        onClose={() => {
          const next = overlay?.kind === "reveal" ? overlay.thenOpen : undefined;
          setOverlay(null);
          if (next) setParams({ endpoint: next });
        }}
      />

      <ConfirmDialog
        open={overlay?.kind === "delete"}
        title="Delete this endpoint?"
        body={
          <>
            <span className="break-all font-mono text-xs text-fg">{overlay?.kind === "delete" ? overlay.endpoint.url : ""}</span> stops receiving events and its delivery history is deleted. This cannot be undone.
          </>
        }
        confirmLabel="Delete endpoint"
        onClose={() => setOverlay(null)}
        onConfirm={() => {
          if (overlay?.kind !== "delete") return;
          const { id } = overlay.endpoint;
          remove.mutate(id);
          setOverlay(null);
          if (selectedId === id) setParams({ endpoint: null });
        }}
      />
    </>
  );
}
