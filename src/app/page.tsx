import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { RequestTicker } from "@/components/landing/request-ticker";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonStyles } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-5">
      <header className="flex items-center justify-between py-5">
        <Logo />
        <ThemeToggle />
      </header>

      <section className="grid flex-1 items-center gap-12 py-10 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <div>
          <p className="mb-5 font-mono text-xs uppercase tracking-[0.14em] text-fg-subtle">
            API console for small teams
          </p>
          <h1 className="text-balance text-4xl font-medium leading-[1.04] tracking-[-0.04em] sm:text-6xl">
            See what your API is doing right now.
          </h1>
          <p className="mt-6 max-w-md text-pretty text-fg-muted">
            Conduit keeps your keys, traffic and webhooks in a single view, so the answer to
            &ldquo;what just broke?&rdquo; takes seconds instead of a grep.
          </p>
          <div className="mt-8 flex items-center gap-5">
            <Link href="/overview" className={buttonStyles({ variant: "primary", size: "lg" })}>
              Open the console
            </Link>
            <Link
              href="/design"
              className="text-sm text-fg-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-fg hover:decoration-fg"
            >
              Design system
            </Link>
          </div>
        </div>

        <RequestTicker />
      </section>
    </main>
  );
}
