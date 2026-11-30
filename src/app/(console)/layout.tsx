import { redirect } from "next/navigation";
import { Providers } from "@/components/providers";
import { CommandPalette } from "@/components/shell/command-palette";
import { MobileDrawer } from "@/components/shell/mobile-drawer";
import { Sidebar } from "@/components/shell/sidebar";
import { TopBar } from "@/components/shell/top-bar";
import { CreateWorkspace } from "@/components/workspace/create-workspace";
import { WorkspaceProvider } from "@/components/workspace/workspace-provider";
import { getWorkspaceContext } from "@/lib/workspace";

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  // Defence in depth: the proxy already redirects, but a layout must not trust that it ran.
  const ctx = await getWorkspaceContext();
  if (!ctx) redirect("/sign-in");

  const shell = (inner: React.ReactNode) => (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-50 rounded-control bg-signal px-3 py-2 text-sm font-medium text-signal-fg focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      {inner}
    </div>
  );

  // Fresh accounts have no workspace. Everything below needs one, so onboard first.
  if (!ctx.active) {
    return (
      <Providers>
        <main id="main" className="px-4">
          <CreateWorkspace />
        </main>
      </Providers>
    );
  }

  return (
    <Providers>
      <WorkspaceProvider value={{ workspaces: ctx.workspaces, active: ctx.active }}>
        {shell(
          <>
            <Sidebar email={ctx.user.email} />
            <div className="flex min-w-0 flex-col">
              <TopBar />
              <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8">
                {children}
              </main>
            </div>
            <MobileDrawer email={ctx.user.email} />
            <CommandPalette />
          </>,
        )}
      </WorkspaceProvider>
    </Providers>
  );
}
