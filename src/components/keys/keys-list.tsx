"use client";

import { BanIcon, RotateIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { maskedKey, shortDate, timeAgo } from "@/lib/format";
import { keyStatus } from "@/lib/keys/status";
import type { ApiKey } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";
import { KeyStatusBadge } from "./key-status-badge";

type Handlers = { canManage: boolean; onRotate: (k: ApiKey) => void; onRevoke: (k: ApiKey) => void };

function Scopes({ scopes }: { scopes: string[] }) {
  const shown = scopes.slice(0, 1);
  const rest = scopes.length - shown.length;
  return (
    <span className="flex items-center gap-1 whitespace-nowrap" title={scopes.join(", ")}>
      {shown.map((s) => (
        <Badge key={s}>{s}</Badge>
      ))}
      {rest > 0 && <Badge>+{rest}</Badge>}
    </span>
  );
}

function Actions({ k, canManage, onRotate, onRevoke }: Handlers & { k: ApiKey }) {
  const s = keyStatus(k);
  if (!canManage || s === "revoked" || s === "expired") return null;
  return (
    <div className="flex justify-end gap-1">
      <Button size="sm" variant="ghost" onClick={() => onRotate(k)} aria-label={`Rotate ${k.name}`}>
        <RotateIcon className="size-4" />
        Rotate
      </Button>
      <Button size="sm" variant="ghost" onClick={() => onRevoke(k)} aria-label={`Revoke ${k.name}`} className="hover:text-danger">
        <BanIcon className="size-4" />
        Revoke
      </Button>
    </div>
  );
}

const Time = ({ iso, empty }: { iso: string | null; empty: string }) =>
  iso ? (
    <time dateTime={iso} title={shortDate(iso)} suppressHydrationWarning>
      {timeAgo(iso)}
    </time>
  ) : (
    <span className="text-fg-subtle">{empty}</span>
  );

export function KeysTable({ keys, ...h }: { keys: ApiKey[] } & Handlers) {
  return (
    <div className="hidden overflow-hidden rounded-panel border border-line md:block">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">API keys</caption>
        <thead className="border-b border-line bg-surface text-xs text-fg-subtle">
          <tr>
            {["Name", "Environment", "Permissions", "Last used", "Status"].map((c) => (
              <th key={c} scope="col" className="whitespace-nowrap px-4 py-2.5 font-medium">
                {c}
              </th>
            ))}
            <th scope="col" className="px-4 py-2.5 text-right font-medium">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {keys.map((k) => (
            <tr key={k.id} className={cn("transition-colors hover:bg-surface/70", keyStatus(k) === "revoked" && "text-fg-subtle")}>
              <td className="px-4 py-3">
                <p className="font-medium text-fg">{k.name}</p>
                <p className="mt-0.5 font-mono text-xs text-fg-subtle" title={`Created ${shortDate(k.created_at)}`}>
                  {maskedKey(k.prefix)}
                </p>
              </td>
              <td className="px-4 py-3">
                <Badge tone={k.environment === "live" ? "signal" : "info"}>{k.environment}</Badge>
              </td>
              <td className="px-4 py-3">
                <Scopes scopes={k.scopes} />
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-fg-muted">
                <Time iso={k.last_used_at} empty="Never" />
              </td>
              <td className="whitespace-nowrap px-4 py-3">
                <KeyStatusBadge k={k} />
              </td>
              <td className="px-3 py-2">
                <Actions k={k} {...h} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function KeysCards({ keys, ...h }: { keys: ApiKey[] } & Handlers) {
  return (
    <ul className="grid gap-3 md:hidden">
      {keys.map((k) => (
        <li key={k.id} className="rounded-panel border border-line bg-surface p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-medium">{k.name}</p>
              <p className="mt-0.5 font-mono text-xs text-fg-subtle">{maskedKey(k.prefix)}</p>
            </div>
            <KeyStatusBadge k={k} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Badge tone={k.environment === "live" ? "signal" : "info"}>{k.environment}</Badge>
            <Scopes scopes={k.scopes} />
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
            <div>
              <dt className="text-fg-subtle">Last used</dt>
              <dd className="text-fg-muted">
                <Time iso={k.last_used_at} empty="Never" />
              </dd>
            </div>
            <div>
              <dt className="text-fg-subtle">Created</dt>
              <dd className="text-fg-muted">
                <Time iso={k.created_at} empty="" />
              </dd>
            </div>
          </dl>
          {h.canManage && keyStatus(k) !== "revoked" && keyStatus(k) !== "expired" && (
            <div className="mt-3 border-t border-line pt-2">
              <Actions k={k} {...h} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
