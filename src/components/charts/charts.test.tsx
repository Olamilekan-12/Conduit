import { render, screen, within } from "@testing-library/react";
import { RankedBars } from "./ranked-bars";
import { StatTile } from "./stat-tile";

describe("StatTile", () => {
  it("shows a signed delta with a plain-language cue for assistive tech, not colour alone", () => {
    render(<StatTile label="Error rate" value="2.4%" delta={{ pct: 0.051, tone: "bad", vs: "vs prior 14d" }} />);
    expect(screen.getByText("+5.1%")).toBeInTheDocument();
    expect(screen.getByText(", worse")).toHaveClass("sr-only");
    expect(screen.getByText("vs prior 14d")).toBeInTheDocument();
  });
  it("uses a real minus sign for decreases and says Flat for noise-level moves", () => {
    const { rerender } = render(<StatTile label="p95" value="268" unit="ms" delta={{ pct: -0.096, tone: "good", vs: "vs prior" }} />);
    expect(screen.getByText("−9.6%")).toBeInTheDocument();
    rerender(<StatTile label="p95" value="268" delta={{ pct: 0.001, tone: "neutral", vs: "vs prior" }} />);
    expect(screen.getByText("Flat")).toBeInTheDocument();
  });
  it("says so when there is no baseline instead of showing a fake percentage", () => {
    render(<StatTile label="Requests" value="0" delta={{ pct: null, tone: "neutral", vs: "vs prior 7d" }} />);
    expect(screen.getByText(/No data/)).toBeInTheDocument();
  });
  it("renders the unit next to the value", () => {
    render(<StatTile label="p50" value="47" unit="ms" />);
    expect(screen.getByText("ms")).toBeInTheDocument();
  });
});

describe("RankedBars", () => {
  const rows = [
    { id: "a", label: "Checkout widget", sub: "sk_live_9qTi", value: 200, errors: 4 },
    { id: "b", label: "Staging", sub: "sk_test_DhUC", value: 100, errors: 0 },
  ];
  it("sizes bars relative to the largest and exposes each row's detail", () => {
    render(<RankedBars rows={rows} color="blue" title="By key" unit="requests" />);
    const first = screen.getByLabelText("Checkout widget: 200 requests, 4 server errors");
    const second = screen.getByLabelText("Staging: 100 requests, 0 server errors");
    const width = (el: HTMLElement) => (el.querySelector("[style*=width]") as HTMLElement).style.width;
    expect(width(first)).toBe("100%");
    expect(width(second)).toBe("50%");
  });
  it("includes a table with every value so nothing depends on hovering", () => {
    render(<RankedBars rows={rows} color="blue" title="By key" unit="requests" />);
    const table = screen.getByRole("table", { hidden: true });
    expect(within(table).getByText("67%", { exact: false })).toBeInTheDocument();
    expect(within(table).getAllByRole("row", { hidden: true })).toHaveLength(3);
  });
  it("shows an empty message instead of an empty chart", () => {
    render(<RankedBars rows={[]} color="blue" title="By key" unit="requests" />);
    expect(screen.getByText("No traffic in this period.")).toBeInTheDocument();
  });
});
