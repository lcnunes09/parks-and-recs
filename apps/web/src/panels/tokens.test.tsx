import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "../App.tsx";
import { createOfficeStore } from "../store/office-store.ts";
import { row } from "../test-support/rows.ts";
import { AgentCard } from "./AgentCard.tsx";
import { ChatSection } from "./ChatSection.tsx";
import { TokensTab } from "./TokensTab.tsx";

const ON = {
  on: true,
  today: {
    fun: 12_400,
    funTotal: 80_000,
    growth: 3_100,
    growthTotal: 5_000,
    bonus: 800,
    bonusTotal: 2_000,
    month: 41_000,
  },
  days: [
    { day: "2026-12-04", fun: 9_000, growth: 4_000, bonus: 0 },
    { day: "2026-12-05", fun: 12_400, growth: 3_100, bonus: 800 },
  ],
  agents: [{ agentId: "builder", fun: 1_200, bonus: 0 }],
  star: "builder",
  thoughts: [{ agentId: "builder", text: "Two projects, one good day." }],
};

describe("TokensTab", () => {
  it('Reading today: shows "12.4k / 80k" and "3.1k / 5k" with matching bars, and the last days newest first', () => {
    render(<TokensTab budget={ON} starName="Leo" />);

    expect(screen.getByText("Fun wallet, whole team").parentElement?.textContent).toContain("12.4k / 80k");
    expect(screen.getByRole("meter", { name: "Fun wallet, whole team" }).getAttribute("aria-valuenow")).toBe(
      "12400",
    );
    expect(screen.getByRole("meter", { name: "Growth pool" }).getAttribute("aria-valuemax")).toBe("5000");
    expect(screen.getByText("Growth pool", { selector: "small" }).parentElement?.textContent).toContain(
      "3.1k / 5k",
    );
    expect(screen.getByText("Leo ★, one time only.")).toBeDefined();
    expect(screen.getByText("41k")).toBeDefined();
    const rows = within(screen.getByRole("table", { name: "Last seven days" })).getAllByRole("row");
    expect(rows[1]?.textContent).toContain("12.4k");
    expect(rows[2]?.textContent).toContain("9k");
  });

  it('No key: says "The fun budget is off" and how to turn it on', () => {
    render(<TokensTab budget={{ on: false }} />);
    expect(screen.getByText("The fun budget is off.")).toBeDefined();
    expect(screen.queryByRole("meter")).toBeNull();
  });

  it("says when nothing was used yet and when there is no star", () => {
    render(<TokensTab budget={{ ...ON, days: [] }} />);
    expect(screen.getByText("Nothing used yet.")).toBeDefined();
    expect(screen.getByText("No Agent of the Week yet.")).toBeDefined();
  });
});

describe("the budget on cards, names and the chat", () => {
  it("shows the fun wallet, Today's thought and the ★ on the star's card", () => {
    const leo = {
      ...row("builder", "Builder", { state: "idle" }),
      star: true as const,
      wallet: "1.2k / 10k",
      thought: "A good day.",
    };
    render(<AgentCard row={leo} now={0} onClose={() => undefined} />);

    const card = screen.getByRole("dialog");
    expect(within(card).getByText("1.2k / 10k")).toBeDefined();
    expect(within(card).getByText("A good day.")).toBeDefined();
    expect(within(card).getByRole("img", { name: "Agent of the Week" })).toBeDefined();
  });

  it("marks lines written from the budget as fun tokens", () => {
    render(
      <ChatSection
        rows={[]}
        chat={[
          { at: 0, from: "builder", text: "A good day.", kind: "social", fun: true },
          { at: 0, from: "builder", text: "Coffee?", kind: "social" },
        ]}
        open
        onToggle={() => undefined}
      />,
    );
    expect(screen.getAllByText(/fun tokens/)).toHaveLength(1);
  });

  it("puts a Tokens tab in the office, and a ★ by the star's name in the team", () => {
    const store = createOfficeStore();
    store.getState().apply({
      type: "snapshot",
      team: [
        {
          agentId: "builder",
          name: "Leo",
          title: "Builder",
          kind: "claude-code-subagent",
          desk: [],
          seat: 4,
        },
      ],
      agents: [],
      budget: ON,
    });
    render(<App store={store} has3D={false} />);

    expect(
      within(screen.getByRole("navigation", { name: "Team" })).getByRole("img", {
        name: "Agent of the Week",
      }),
    ).toBeDefined();
    fireEvent.click(screen.getByRole("tab", { name: "Tokens" }));
    expect(screen.getByRole("heading", { level: 2, name: "Tokens" })).toBeDefined();
    expect(screen.getByText("Leo ★, one time only.")).toBeDefined();
  });
});
