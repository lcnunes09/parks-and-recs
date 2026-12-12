import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { row } from "../test-support/rows.ts";
import { KeyHelp } from "./KeyHelp.tsx";
import { OfflineBanner } from "./OfflineBanner.tsx";
import { SummaryLine } from "./SummaryLine.tsx";
import { cloudWorkWords } from "./cloud-work.ts";

const NOW = Date.UTC(2026, 11, 4, 17, 30);

describe("SummaryLine", () => {
  it('reads "2 working · 1 needs you · 5 free" with the local time', () => {
    const rows = [
      row("a", "A", { state: "calling_tool" }),
      row("b", "B", { state: "calling_tool" }),
      row("c", "C", { state: "blocked" }),
      ...["d", "e", "f", "g", "h"].map((id) => row(id, id, { state: "idle" })),
    ];

    render(<SummaryLine rows={rows} now={NOW} timeZone="America/Denver" />);

    expect(screen.getByRole("status").textContent).toBe("2 working · 1 needs you · 5 free");
    expect(screen.getByText("10:30 AM")).toBeDefined();
  });
});

describe("SummaryLine release", () => {
  it('reads "Parks & Recs | v0.7.0", with the bar as quiet decoration', () => {
    const { container } = render(
      <SummaryLine rows={[]} now={NOW} version="v0.7.0" timeZone="America/Denver" />,
    );

    const title = container.querySelector("strong");
    expect(title?.textContent).toBe("Parks & Recs | v0.7.0");
    expect(screen.getByText("v0.7.0").className).toBe("version");
    expect(container.querySelector(".sep")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("shows only the office name until the office says which release it is", () => {
    const { container } = render(<SummaryLine rows={[]} now={NOW} timeZone="America/Denver" />);

    expect(container.querySelector("strong")?.textContent).toBe("Parks & Recs");
  });
});

describe("cloudWorkWords", () => {
  it("Relay not set up: one line says how to set it up", () => {
    expect(cloudWorkWords({ on: false })).toBe("Cloud work: not set up · see docs/cloud-crew.md");
  });

  it("Waiting for the first cloud thread: the line says it is on", () => {
    expect(cloudWorkWords({ on: true })).toBe("Cloud work: on");
  });

  it("Wrong read key: the line says the relay refused the key", () => {
    expect(cloudWorkWords({ on: true, refused: true })).toBe(
      "Cloud work: Read key refused. See docs/cloud-crew.md",
    );
  });
});

describe("OfflineBanner", () => {
  it("says the office is offline only while it is", () => {
    const { rerender } = render(<OfflineBanner status="offline" />);
    expect(screen.getByRole("alert").textContent).toBe("The office is offline, reconnecting…");

    rerender(<OfflineBanner status="live" />);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("KeyHelp", () => {
  it("explains how to get the private link", () => {
    render(<KeyHelp />);

    expect(screen.getByText("npm run office:open")).toBeDefined();
  });
});
