import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import type { WebhookEndpoint } from "@/lib/supabase/types";
import { maskedSecret, type Health } from "@/lib/webhooks/health";
import { cn } from "@/lib/utils";

function HealthBadge({ h }: { h: Health }) {
  if (h.tone === "none") return <Badge>No deliveries yet</Badge>;
  const pct = Math.round((h.rate ?? 0) * 100);
  return (
    <Badge tone={h.tone === "ok" ? "ok" : h.tone === "warn" ? "warn" : "danger"} dot>
      {pct}% delivered
      <span className="sr-only"> over the last {h.total} deliveries</span>
    </Badge>
  );
}

export function EndpointCard({ endpoint, health, canManage, onOpen, onToggle }: { endpoint: WebhookEndpoint; health: Health; canManage: boolean; onOpen: () => void; onToggle: (enabled: boolean) => void }) {
  let host = endpoint.url;
  let path = "";
  try {
    const u = new URL(endpoint.url);
    host = u.host;
    path = u.pathname === "/" ? "" : u.pathname + u.search;
  } catch {}
  const shown = endpoint.events.slice(0, 3);

  return (
    <li className={cn("rounded-panel border border-line bg-surface transition-colors hover:border-line-strong", !endpoint.enabled && "opacity-75")}>
      <div className="flex items-start gap-3 p-4 sm:p-5">
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 rounded text-left" aria-label={`Open ${endpoint.url}`}>
          <p className="truncate font-mono text-[13px]">
            <span className="text-fg">{host}</span>
            <span className="text-fg-subtle">{path}</span>
          </p>
          {endpoint.description && <p className="mt-1 text-[13px] text-fg-muted">{endpoint.description}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {shown.map((e) => (
              <Badge key={e}>{e}</Badge>
            ))}
            {endpoint.events.length > shown.length && <Badge>+{endpoint.events.length - shown.length}</Badge>}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
            <HealthBadge h={health} />
            <span className="font-mono text-xs text-fg-subtle">{maskedSecret(endpoint.secret_last4)}</span>
          </div>
        </button>
        {canManage && <Switch checked={endpoint.enabled} onChange={onToggle} label={endpoint.enabled ? "On" : "Paused"} />}
      </div>
    </li>
  );
}
