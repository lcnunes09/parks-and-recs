import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NeedBars } from "./NeedBars.tsx";

describe("NeedBars", () => {
  it("Reading needs: five labelled bars that say their level in words for screen readers", () => {
    render(<NeedBars needs={{ energy: 0.9, coffee: 0.2, hunger: 0.6, fun: 0.5, company: 0.8 }} />);

    const bars = screen.getAllByRole("meter");
    expect(bars).toHaveLength(5);
    expect(bars.map((bar) => bar.getAttribute("aria-valuetext"))).toEqual([
      "Energy: full",
      "Coffee: low",
      "Hunger: okay",
      "Fun: okay",
      "Company: full",
    ]);
    expect(screen.getByText("Coffee")).toBeDefined();
  });

  it("gives each need its own row: the name, the bar, and its level in a word you can read", () => {
    const { container } = render(
      <NeedBars needs={{ energy: 0.9, coffee: 0.2, hunger: 0.6, fun: 0.5, company: 0.8 }} />,
    );

    const rows = [...container.querySelectorAll(".need-row")];
    expect(rows.map((row) => row.textContent)).toEqual([
      "EnergyFull",
      "CoffeeLow",
      "HungerOkay",
      "FunOkay",
      "CompanyFull",
    ]);
    expect(rows.map((row) => row.getAttribute("data-level"))).toEqual([
      "full",
      "low",
      "okay",
      "okay",
      "full",
    ]);
  });
});
