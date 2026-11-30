"use client";

import { useEffect, useMemo, useState } from "react";
import { PlusIcon, SearchIcon } from "@/components/icons";
import { EmptyState } from "@/components/shell/empty-state";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { filterKeys, type KeyFilters } from "@/lib/keys/status";
import type { ApiKey } from "@/lib/supabase/types";
import { oneOf, useUrlParams } from "@/lib/use-url-params";
import { CreateKeyDialog } from "./create-key-dialog";
import { KeysCards, KeysTable } from "./keys-list";
import { SecretReveal } from "./secret-reveal";
import { useKeys, useRevokeKey, useRotateKey } from "./use-keys";

const ENVS = ["all", "live", "test"] as const;
const STATUSES = ["active", "revoked", "all"] as const;

type Overlay =
  | { kind: "reveal"; name: string; secret: string; rotated: boolean }
  | { kind: "revoke"; key: ApiKey }
  | { kind: "rotate"; key: ApiKey }
  | null;

export function KeysView({ workspaceId, canManage, initialKeys }: { workspaceId: string; canManage: boolean; initialKeys: ApiKey[] }) {
  const { data: keys, isError, refetch, isFetching } = useKeys(workspaceId, initialKeys);
  const revoke = useRevokeKey(workspaceId);
  const rotate = useRotateKey(workspaceId);
  const { params, setParams } = useUrlParams();

  const env = oneOf(params.get("env"), ENVS, "all");
  const status = oneOf(params.get("status"), STATUSES, "active");
  const [q, setQ] = useState(params.get("q") ?? "");
  const [overlay, setOverlay] = useState<Overlay>(null);
  const createOpen = params.get("new") === "1" && canManage;

  // Typing filters instantly from local state; the URL catches up after a pause so it stays shareable.
  useEffect(() => {
    const t = setTimeout(() => setParams({ q: q || null }), 250);
    return () => clearTimeout(t);
  }, [q, setParams]);

  const visible = useMemo(() => filterKeys(keys, { q, env, status } satisfies KeyFilters), [keys, q, env, status]);
  const hasFilters = q !== "" || env !== "all" || status !== "active";
  const closeCreate = () => setParams({ new: null });

  const handlers = { canManage, onRotate: (key: ApiKey) => setOverlay({ kind: "rotate", key }), onRevoke: (key: ApiKey) => setOverlay({ kind: "revoke", key }) };

  return (
    <>
      <PageHeader
        title="API keys"
        description="Create, scope, rotate and revoke the keys your services use."
        actions={
          <Button variant="primary" disabled={!canManage} title={canManage ? undefined : "Only owners and admins can create keys"} onClick={() => setParams({ new: "1" })}>
            <PlusIcon className="size-4" />
            Create key
          </Button>
        }
      />

      {!canManage && (
        <p className="mb-4 rounded-control border border-line bg-surface px-3 py-2 text-[13px] text-fg-muted">
          You have read-only access in this workspace. Ask an owner or admin to change keys.
        </p>
      )}

      {isError && (
        <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-control border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] text-danger">
          Could not refresh the list. Showing the last version we have.
          <Button size="sm" variant="secondary" onClick={() => refetch()} disabled={isFetching}>
            Retry
          </Button>
        </div>
      )}

      {keys.length === 0 ? (
        <EmptyState
          title="No keys in this workspace"
          body="Keys you create appear here. Secrets are shown once, at creation."
          action={canManage && <Button variant="primary" onClick={() => setParams({ new: "1" })}>Create your first key</Button>}
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <Input
              className="w-full sm:w-72"
              leading={<SearchIcon className="size-4" />}
              placeholder="Search name or prefix"
              aria-label="Search keys"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <Segmented label="Environment" value={env} onChange={(v) => setParams({ env: v === "all" ? null : v })} options={ENVS.map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }))} />
            <Segmented label="Status" value={status} onChange={(v) => setParams({ status: v === "active" ? null : v })} options={STATUSES.map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }))} />
            <p className="ml-auto text-[13px] text-fg-subtle" aria-live="polite">
              {visible.length} of {keys.length} keys
            </p>
          </div>

          {visible.length === 0 ? (
            <EmptyState
              title="No keys match"
              body="Try a different search or clear the filters."
              action={
                hasFilters && (
                  <Button
                    onClick={() => {
                      setQ("");
                      setParams({ q: null, env: null, status: null });
                    }}
                  >
                    Clear filters
                  </Button>
                )
              }
            />
          ) : (
            <>
              <KeysTable keys={visible} {...handlers} />
              <KeysCards keys={visible} {...handlers} />
            </>
          )}
        </>
      )}

      <CreateKeyDialog
        open={createOpen}
        workspaceId={workspaceId}
        onClose={closeCreate}
        onCreated={({ key, secret }) => {
          closeCreate();
          setOverlay({ kind: "reveal", name: key.name, secret, rotated: false });
        }}
      />

      <SecretReveal
        open={overlay?.kind === "reveal"}
        name={overlay?.kind === "reveal" ? overlay.name : ""}
        secret={overlay?.kind === "reveal" ? overlay.secret : ""}
        rotated={overlay?.kind === "reveal" && overlay.rotated}
        onClose={() => setOverlay(null)}
      />

      <ConfirmDialog
        open={overlay?.kind === "revoke"}
        title="Revoke this key?"
        body={
          <>
            <span className="text-fg">{overlay?.kind === "revoke" ? overlay.key.name : ""}</span> stops working immediately. Any service still using it will start getting 401 errors. This cannot be undone.
          </>
        }
        confirmLabel="Revoke key"
        onClose={() => setOverlay(null)}
        onConfirm={() => {
          if (overlay?.kind !== "revoke") return;
          revoke.mutate(overlay.key.id);
          setOverlay(null);
        }}
      />

      <ConfirmDialog
        open={overlay?.kind === "rotate"}
        title="Rotate this key?"
        tone="primary"
        body={
          <>
            We create a new key with the same permissions and revoke <span className="text-fg">{overlay?.kind === "rotate" ? overlay.key.name : ""}</span> right away. Update your services before you close the next dialog.
          </>
        }
        confirmLabel="Rotate key"
        pending={rotate.isPending}
        onClose={() => setOverlay(null)}
        onConfirm={() => {
          if (overlay?.kind !== "rotate") return;
          rotate.mutate(overlay.key.id, {
            onSuccess: ({ key, secret }) => setOverlay({ kind: "reveal", name: key.name, secret, rotated: true }),
            onError: () => setOverlay(null),
          });
        }}
      />
    </>
  );
}

