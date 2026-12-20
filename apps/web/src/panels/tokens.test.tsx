import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "../App.tsx";
import { createOfficeStore } from "../store/office-store.ts";
import { named, row } from "../test-support/rows.ts";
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

const CONTEST = {
  winner: "builder",
  tokensKnown: false,
  rows: [
    { agentId: "builder", minutes: 240, workingTurns: 12, days: 3, percent: 62 },
    { agentId: "reviewer", minutes: 95, workingTurns: 8, days: 2, percent: 38 },
  ],
};
const TEAM = [
  named("builder", "Leo", "Builder", { state: "idle" }),
  named("reviewer", "Priya", "Reviewer", { state: "idle" }),
];

describe("Last week's Agent of the Week (spec: The owner can see how it was decided)", () => {
  it("Looking at the contest: a row per teammate with the three numbers, and the ★ on the winner", () => {
    render(<TokensTab budget={{ ...ON, contest: CONTEST }} rows={TEAM} />);
    expect(screen.getByText("Leo got the ★ for last week.")).toBeDefined();
    const table = screen.getByRole("table", { name: "Last week's contest" });
    const lines = within(table).getAllByRole("row");
    expect(lines[1]?.textContent).toContain("Leo ★");
    expect(lines[1]?.textContent).toContain("4 h");
    expect(lines[1]?.textContent).toContain("12");
    expect(lines[1]?.textContent).toContain("62%");
    expect(lines[2]?.textContent).toContain("Priya");
    expect(lines[2]?.textContent).toContain("1 h 35 min");
    expect(within(table).queryByText("Work tokens")).toBeNull();
    expect(screen.getByText(/Work tokens were not known last week/)).toBeDefined();
  });

  it("shows each teammate's work tokens when they were known", () => {
    const withTokens = {
      ...CONTEST,
      tokensKnown: true,
      rows: CONTEST.rows.map((r, i) => ({ ...r, tokens: i === 0 ? 1_200_000 : 300_000 })),
    };
    render(<TokensTab budget={{ ...ON, contest: withTokens }} rows={TEAM} />);
    const table = screen.getByRole("table", { name: "Last week's contest" });
    expect(within(table).getByText("Work tokens")).toBeDefined();
    expect(within(table).getByText("1.2M")).toBeDefined();
    expect(screen.queryByText(/Work tokens were not known/)).toBeNull();
  });

  it("A week with no star: still shows everyone's numbers, with the reason", () => {
    const { winner: _won, ...rest } = CONTEST;
    const none = { ...rest, reason: "one-sided" as const };
    render(<TokensTab budget={{ ...ON, contest: none }} rows={TEAM} />);
    expect(screen.getByText("No Agent of the Week: one teammate did nearly all the work.")).toBeDefined();
    expect(
      within(screen.getByRole("table", { name: "Last week's contest" })).queryByText("Leo ★"),
    ).toBeNull();
  });

  it("says the other reason too, and shows nothing when the office has no contest to show", () => {
    const { winner: _won, ...rest } = CONTEST;
    const thin = { ...rest, reason: "too-few" as const };
    const { unmount } = render(<TokensTab budget={{ ...ON, contest: thin }} rows={TEAM} />);
    expect(
      screen.getByText("No Agent of the Week: fewer than two teammates had a full week of work."),
    ).toBeDefined();
    unmount();
    render(<TokensTab budget={ON} rows={TEAM} />);
    expect(screen.queryByRole("table", { name: "Last week's contest" })).toBeNull();
  });
});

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

    // Free starts folded; the ★ shows by the name in the open list.
    fireEvent.click(
      within(screen.getByRole("region", { name: "Free" })).getByRole("button", { name: /free/ }),
    );
    expect(
      within(screen.getByRole("region", { name: "Free" })).getByRole("img", {
        name: "Agent of the Week",
      }),
    ).toBeDefined();
    fireEvent.click(screen.getByRole("tab", { name: "Tokens" }));
    expect(screen.getByRole("heading", { level: 2, name: "Tokens" })).toBeDefined();
    expect(screen.getByText("Leo ★, one time only.")).toBeDefined();
  });
});
