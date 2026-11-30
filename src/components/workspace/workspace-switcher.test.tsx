import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { WorkspaceSummary } from "@/lib/workspace-types";
import { WorkspaceProvider } from "./workspace-provider";
import { WorkspaceSwitcher } from "./workspace-switcher";

const setActive = vi.hoisted(() => vi.fn(async () => ({ ok: true as const, data: null })));
vi.mock("@/app/(console)/actions", () => ({ setActiveWorkspace: setActive }));

const ws = (id: string, name: string, plan: WorkspaceSummary["plan"]): WorkspaceSummary => ({ id, slug: id, name, plan, role: "owner" });
const list = [ws("a", "Acme Payments", "pro"), ws("n", "Northwind Labs", "team"), ws("s", "Personal sandbox", "free")];

function setup() {
  return render(
    <WorkspaceProvider value={{ workspaces: list, active: list[0] }}>
      <WorkspaceSwitcher />
    </WorkspaceProvider>,
  );
}
beforeEach(() => setActive.mockClear());

describe("WorkspaceSwitcher", () => {
  it("opens, moves focus with arrows, and switches with Enter", async () => {
    const user = userEvent.setup();
    setup();
    const trigger = screen.getByRole("button", { name: /acme payments/i });
    await user.click(trigger);
    expect(screen.getByRole("menuitemradio", { name: /acme payments/i })).toHaveFocus();

    await user.keyboard("{ArrowDown}{Enter}");
    expect(setActive).toHaveBeenCalledWith("n");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("does not call the server when the current workspace is re-selected", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole("button"));
    await user.keyboard("{Enter}");
    expect(setActive).not.toHaveBeenCalled();
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole("button"));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("button")).toHaveFocus();
  });
});
