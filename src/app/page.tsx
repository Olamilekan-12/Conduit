import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonStyles } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function Home() {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <div className="bg-grid absolute inset-0 -z-10" />
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <ThemeToggle />
      </header>
      <section className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 pb-24">
        <Badge tone="signal" dot className="mb-6 w-fit">
          v0.1 · in development
        </Badge>
        <h1 className="max-w-3xl text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.035em] sm:text-6xl">
          Every request, key and webhook — <span className="text-signal">in one place.</span>
        </h1>
        <p className="mt-5 max-w-xl text-pretty text-base text-fg-muted sm:text-lg">
          The console for teams who ship APIs. Rotate keys, watch live traffic, replay failed
          webhooks and test endpoints without leaving the browser.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/design" className={buttonStyles({ variant: "primary", size: "lg" })}>
            View design system
          </Link>
        </div>
      </section>
    </main>
  );
}
