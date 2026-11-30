import { render, screen } from "@testing-library/react";
import { Badge, statusTone } from "./badge";

describe("statusTone", () => {
  it.each([
    [200, "ok"],
    [302, "info"],
    [404, "warn"],
    [429, "warn"],
    [503, "danger"],
  ])("maps %i to %s", (code, tone) => {
    expect(statusTone(code)).toBe(tone);
  });
});

describe("Badge", () => {
  it("renders children and hides the decorative dot from assistive tech", () => {
    const { container } = render(<Badge dot>live</Badge>);
    expect(screen.getByText("live")).toBeInTheDocument();
    expect(container.querySelector("[aria-hidden]")).not.toBeNull();
  });
});
