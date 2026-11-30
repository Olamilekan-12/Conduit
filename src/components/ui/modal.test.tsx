import { act, render, screen } from "@testing-library/react";
import { Modal } from "./modal";

// jsdom has no <dialog> behaviour. Model the parts that matter, including the async "close" event
// the platform fires even for programmatic close() calls.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    queueMicrotask(() => this.dispatchEvent(new Event("close")));
  };
});

const flush = () => act(() => Promise.resolve());

describe("Modal", () => {
  it("renders children only while open, so inner state resets between openings", () => {
    const { rerender } = render(<Modal open={false} onClose={() => {}} label="x">hello</Modal>);
    expect(screen.queryByText("hello")).not.toBeInTheDocument();
    rerender(<Modal open onClose={() => {}} label="x">hello</Modal>);
    expect(screen.getByText("hello")).toBeInTheDocument();
  });

  it("does NOT call onClose when the parent closes it programmatically (regression: lost secret on dialog handoff)", async () => {
    const onClose = vi.fn();
    const { rerender } = render(<Modal open onClose={onClose} label="x">body</Modal>);
    rerender(<Modal open={false} onClose={onClose} label="x">body</Modal>);
    await flush();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("calls onClose when the user closes it (Escape fires close while still open)", () => {
    const onClose = vi.fn();
    render(<Modal open onClose={onClose} label="x">body</Modal>);
    screen.getByRole("dialog", { hidden: true }).dispatchEvent(new Event("close"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("blocks Escape and backdrop clicks when not dismissible", () => {
    const onClose = vi.fn();
    render(<Modal open onClose={onClose} label="x" dismissible={false}>body</Modal>);
    const dialog = screen.getByRole("dialog", { hidden: true });
    const cancel = new Event("cancel", { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    dialog.click();
    expect(onClose).not.toHaveBeenCalled();
  });
});
