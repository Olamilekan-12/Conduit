import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { workspaces } from "@/config/workspaces";
import { useUi } from "@/stores/ui";
import { WorkspaceSwitcher } from "./workspace-switcher";

beforeEach(() => useUi.setState({ workspaceId: workspaces[0].id }));

describe("WorkspaceSwitcher", () => {
  it("opens, moves focus with arrows, and selects with Enter", async () => {
    const user = userEvent.setup();
    render(<WorkspaceSwitcher />);
    const trigger = screen.getByRole("button", { name: /acme payments/i });
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menuitemradio", { name: /acme payments/i })).toHaveFocus();

    await user.keyboard("{ArrowDown}{Enter}");
    expect(useUi.getState().workspaceId).toBe("northwind");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /northwind labs/i })).toHaveFocus();
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    const user = userEvent.setup();
    render(<WorkspaceSwitcher />);
    await user.click(screen.getByRole("button"));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("button")).toHaveFocus();
  });
});
