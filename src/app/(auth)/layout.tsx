import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme-toggle";

function Snippet() {
  return (
    <figure aria-hidden="true" className="w-full max-w-md rounded-panel border border-line-strong bg-surface font-mono text-[12.5px] leading-6">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5 text-[11px] text-fg-subtle">
        <span>request</span>
        <span>12.4s ago</span>
      </div>
      <pre className="overflow-x-auto px-4 py-3 text-fg-muted">
        <span className="text-ok">curl</span> https://api.acme.dev/v1/charges \{"\n"}
        {"  "}-H <span className="text-warn">&quot;Authorization: Bearer sk_live_4f9a…&quot;</span> \{"\n"}
        {"  "}-d amount=2400 -d currency=usd
      </pre>
      <div className="border-t border-line px-4 py-3">
        <p className="mb-1 text-[11px] text-fg-subtle">
          <span className="text-ok">201</span> Created · 142ms
        </p>
        <pre className="text-fg-muted">
          {"{"} <span className="text-info">&quot;id&quot;</span>: <span className="text-warn">&quot;ch_3Tz81&quot;</span>,{"\n"}
          {"  "}<span className="text-info">&quot;status&quot;</span>: <span className="text-warn">&quot;succeeded&quot;</span> {"}"}
        </pre>
      </div>
    </figure>
  );
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-5 py-5 sm:px-10">
        <header className="flex items-center justify-between">
          <Link href="/" aria-label="Conduit home">
            <Logo />
          </Link>
          <ThemeToggle />
        </header>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</main>
      </div>
      <div className="hidden items-center justify-center border-l border-line bg-surface-2/40 p-10 lg:flex">
        <Snippet />
      </div>
    </div>
  );
}
