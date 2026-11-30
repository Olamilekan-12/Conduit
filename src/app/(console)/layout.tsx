import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { CommandPalette } from "@/components/shell/command-palette";
import { MobileDrawer } from "@/components/shell/mobile-drawer";
import { Sidebar } from "@/components/shell/sidebar";
import { TopBar } from "@/components/shell/top-bar";

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  // Defence in depth: the proxy already redirects, but a layout must not trust that it ran.
  const user = await getUser();
  if (!user) redirect("/sign-in");

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-50 rounded-control bg-signal px-3 py-2 text-sm font-medium text-signal-fg focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      <Sidebar email={user.email} />
      <div className="flex min-w-0 flex-col">
        <TopBar />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
      <MobileDrawer email={user.email} />
      <CommandPalette />
    </div>
  );
}
