import { Badge, statusTone } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type Row = { method: "GET" | "POST" | "PUT" | "DELETE"; path: string; status: number; ms: number; key: string };

const rows: Row[] = [
  { method: "POST", path: "/v1/charges", status: 201, ms: 142, key: "sk_live_4f9a" },
  { method: "GET", path: "/v1/customers/cus_8Hq2", status: 200, ms: 38, key: "sk_live_4f9a" },
  { method: "POST", path: "/v1/webhooks/replay", status: 202, ms: 61, key: "sk_test_91bc" },
  { method: "GET", path: "/v1/invoices?limit=50", status: 200, ms: 87, key: "sk_live_c20e" },
  { method: "PUT", path: "/v1/keys/key_7Lm/rotate", status: 200, ms: 54, key: "sk_live_4f9a" },
  { method: "POST", path: "/v1/charges", status: 429, ms: 9, key: "sk_test_91bc" },
  { method: "GET", path: "/v1/events/evt_3Tz", status: 404, ms: 22, key: "sk_live_c20e" },
  { method: "DELETE", path: "/v1/keys/key_2Qa", status: 204, ms: 47, key: "sk_live_4f9a" },
  { method: "POST", path: "/v1/payouts", status: 503, ms: 3012, key: "sk_live_c20e" },
  { method: "GET", path: "/v1/balance", status: 200, ms: 29, key: "sk_live_4f9a" },
];

const methodColor: Record<Row["method"], string> = {
  GET: "text-info",
  POST: "text-ok",
  PUT: "text-warn",
  DELETE: "text-danger",
};

function Line({ r }: { r: Row }) {
  return (
    <li className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-3 border-b border-line px-4 py-3 font-mono text-[13px] sm:grid-cols-[3.5rem_1fr_auto_4.5rem]">
      <span className={cn("font-medium", methodColor[r.method])}>{r.method}</span>
      <span className="truncate text-fg">{r.path}</span>
      <Badge tone={statusTone(r.status)}>{r.status}</Badge>
      <span className="hidden text-right text-fg-subtle sm:block">{r.ms}ms</span>
    </li>
  );
}

/** Decorative: duplicated list scrolls in a seamless loop, hidden from assistive tech. */
export function RequestTicker({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("overflow-hidden rounded-panel border border-line-strong bg-surface", className)}
    >
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5 font-mono text-[11px] text-fg-subtle">
        <span>live / last 60s</span>
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-signal" />
          streaming
        </span>
      </div>
      <div className="ticker-mask h-[26rem] overflow-hidden">
        <ul className="animate-ticker">
          {[...rows, ...rows].map((r, i) => (
            <Line key={i} r={r} />
          ))}
        </ul>
      </div>
    </div>
  );
}
