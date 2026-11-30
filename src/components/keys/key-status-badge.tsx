import { Badge } from "@/components/ui/badge";
import { timeAgo } from "@/lib/format";
import { keyStatus } from "@/lib/keys/status";
import type { ApiKey } from "@/lib/supabase/types";

export function KeyStatusBadge({ k }: { k: ApiKey }) {
  const s = keyStatus(k);
  if (s === "revoked") return <Badge>Revoked</Badge>;
  if (s === "expired") return <Badge tone="danger">Expired</Badge>;
  if (s === "expiring") return <Badge tone="warn" suppressHydrationWarning>Expires {timeAgo(k.expires_at!)}</Badge>;
  return (
    <Badge tone="ok" dot>
      Active
    </Badge>
  );
}
