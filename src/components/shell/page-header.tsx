import type { ReactNode } from "react";

export function PageHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-medium tracking-[-0.03em] sm:text-[28px]">{title}</h1>
        <p className="mt-1.5 max-w-xl text-sm text-fg-muted">{description}</p>
      </div>
      {actions && <div className="flex min-w-0 max-w-full items-center gap-2">{actions}</div>}
    </div>
  );
}
