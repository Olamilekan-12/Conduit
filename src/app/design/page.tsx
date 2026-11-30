import type { Metadata } from "next";
import { LogoMark, Logo } from "@/components/brand/logo";
import * as Icons from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";

export const metadata: Metadata = { title: "Design system" };

const swatches = ["bg", "surface", "surface-2", "line-strong", "fg-muted", "signal", "ok", "warn", "danger", "info"];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line py-10">
      <h2 className="mb-5 font-mono text-xs uppercase tracking-[0.12em] text-fg-subtle">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignPage() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-8">
      <header className="mb-8 flex items-center justify-between">
        <Logo />
        <ThemeToggle />
      </header>
      <h1 className="text-3xl font-semibold tracking-[-0.03em]">Design system</h1>
      <p className="mt-2 mb-10 text-fg-muted">Tokens, marks and primitives used across Conduit.</p>

      <Section title="Brand">
        <div className="flex items-center gap-6">
          <LogoMark className="size-16" />
          <LogoMark className="size-10" />
          <LogoMark className="size-6" />
        </div>
      </Section>

      <Section title="Color">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {swatches.map((s) => (
            <div key={s} className="overflow-hidden rounded-control border border-line">
              <div className="h-14" style={{ background: `var(--${s})` }} />
              <div className="px-2.5 py-1.5 font-mono text-[11px] text-fg-muted">{s}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Create key</Button>
          <Button>Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Revoke</Button>
          <Button variant="primary" size="sm">Small</Button>
          <Button variant="secondary" size="icon" aria-label="Copy"><Icons.CopyIcon /></Button>
          <Button disabled>Disabled</Button>
        </div>
      </Section>

      <Section title="Badges">
        <div className="flex flex-wrap gap-2">
          <Badge>draft</Badge>
          <Badge tone="signal" dot>live</Badge>
          <Badge tone="ok">200 OK</Badge>
          <Badge tone="info">301</Badge>
          <Badge tone="warn">429</Badge>
          <Badge tone="danger">503</Badge>
        </div>
      </Section>

      <Section title="Inputs">
        <div className="grid max-w-md gap-3">
          <Input placeholder="Search requests…" leading={<Icons.SearchIcon className="size-4" />} aria-label="Search" />
          <Input defaultValue="sk_live_invalid" invalid aria-label="Key" />
          <p className="flex items-center gap-1.5 text-xs text-fg-subtle">
            Open the command palette with <Kbd>⌘</Kbd><Kbd>K</Kbd>
          </p>
        </div>
      </Section>

      <Section title="Icons">
        <div className="grid grid-cols-4 gap-3 sm:grid-cols-7">
          {Object.entries(Icons)
            .filter(([k]) => k.endsWith("Icon"))
            .map(([name, Icon]) => {
              const C = Icon as React.ComponentType;
              return (
                <div key={name} className="flex flex-col items-center gap-2 rounded-control border border-line p-3 text-fg-muted">
                  <C />
                  <span className="font-mono text-[10px]">{name.replace("Icon", "")}</span>
                </div>
              );
            })}
        </div>
      </Section>
    </main>
  );
}
