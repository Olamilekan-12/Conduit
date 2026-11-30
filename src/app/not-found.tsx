import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-5 text-center">
      <div>
        <p className="font-mono text-sm text-fg-subtle">404</p>
        <h1 className="mt-2 text-3xl font-medium tracking-[-0.03em]">No route at this path</h1>
        <p className="mt-2 text-fg-muted">The page moved, or the link was mistyped.</p>
        <Link href="/overview" className={buttonStyles({ variant: "secondary", className: "mt-6" })}>
          Back to overview
        </Link>
      </div>
    </main>
  );
}
