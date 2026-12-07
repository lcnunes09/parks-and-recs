import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AgentWork, WorkView } from "../office-model/index.ts";
import { CEO_LOOK } from "../office-model/index.ts";
import { named } from "../test-support/rows.ts";
import { AgentCard } from "./AgentCard.tsx";
import { BoardTab } from "./BoardTab.tsx";
import { ControlTowerTab } from "./ControlTowerTab.tsx";
import { TeamList } from "./TeamList.tsx";
import { TokenPill } from "./TokenPill.tsx";
import { TokensTab } from "./TokensTab.tsx";

const LEO_WORK: AgentWork = {
  today: 1_234_000,
  week: 4_800_000,
  models: [
    { model: "claude-sonnet-5-5", today: 1_134_000 },
    { model: "claude-haiku-5-5", today: 100_000 },
  ],
  parts: { input: 49_000, cacheWrite: 111_000, cacheRead: 1_050_000, output: 24_000 },
};
const QUIET: AgentWork = {
  today: 0,
  week: 610_000,
  models: [],
  parts: { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 },
};

const leo = {
  ...named("builder", "Leo", "Builder", { state: "calling_tool", tool: "Bash" }),
  work: LEO_WORK,
};
const amara = { ...named("ux-designer", "Amara", "UX designer", { state: "idle" }), work: QUIET };
const rosa = named("release-keeper", "Rosa", "Release keeper", { state: "idle" });
const WORK: WorkView = {
  agents: { builder: LEO_WORK, "ux-designer": QUIET },
  threads: [],
  days: [
    { day: "2026-12-06", work: 4_300_000 },
    { day: "2026-12-07", work: 1_234_000 },
  ],
};
const FUN_ON = {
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
  days: [{ day: "2026-12-07", fun: 12_400, growth: 3_100, bonus: 800 }],
  agents: [{ agentId: "builder", fun: 1_900, bonus: 0 }],
};

describe("tokens on the name tag (spec: Tokens on the name tag in the room)", () => {
  it("A busy agent: a pill with today's work tokens, read aloud in words", () => {
    render(<TokenPill row={leo} />);
    expect(screen.getByRole("img", { name: "Work tokens today: 1.2M" }).textContent).toBe("1.2M");
  });

  it("A quiet agent: no pill", () => {
    const { container } = render(
      <>
        <TokenPill row={amara} />
        <TokenPill row={rosa} />
      </>,
    );
    expect(container.textContent).toBe("");
  });
});

describe("tokens in the Team list (spec: Tokens in the Team list)", () => {
  it('Team row: "1.2M today" once the agent used any today', () => {
    render(
      <TeamList
        rows={[leo, amara, rosa]}
        now={0}
        onSelect={() => undefined}
        ceoLook={CEO_LOOK}
        onOpenYou={() => undefined}
      />,
    );
    const team = screen.getByRole("navigation", { name: "Team" });
    expect(within(team).getByRole("button", { name: /Leo/ }).textContent).toContain("1.2M today");
    expect(within(team).getByRole("button", { name: /Amara/ }).textContent).not.toContain("today");
  });
});

describe("tokens on the card (spec: Tokens on the agent card)", () => {
  it("Reading one agent: today, this week, one line per model, what it is made of, and where it comes from", () => {
    render(<AgentCard row={leo} now={0} onClose={() => undefined} />);
    const tokens = within(screen.getByRole("dialog")).getByRole("region", { name: "Tokens" });
    expect(within(tokens).getByText("Work today").parentElement?.textContent).toContain("1.2M");
    expect(within(tokens).getByText("This week").parentElement?.textContent).toContain("4.8M");
    expect(within(tokens).getByText("Sonnet 5.5").closest("li")?.textContent).toContain("1.1M");
    expect(within(tokens).getByText("Haiku 5.5").closest("li")?.textContent).toContain("100k");
    expect(tokens.textContent).toContain(
      "New 49k · Written to cache 111k · Re-read from cache 1.1M · Written by the model 24k",
    );
    expect(tokens.textContent).toContain("From the session log, counts only.");
  });

  it("Both on one card: the fun wallet sits on its own line, never added to work", () => {
    render(<AgentCard row={{ ...leo, wallet: "1.9k / 10k" }} now={0} onClose={() => undefined} />);
    const tokens = within(screen.getByRole("dialog")).getByRole("region", { name: "Tokens" });
    expect(
      within(tokens)
        .getByText(/Fun wallet/)
        .closest("li")?.textContent,
    ).toContain("1.9k / 10k");
    expect(within(tokens).getByText("Work today").parentElement?.textContent).toContain("1.2M");
  });

  it('Nothing reported: says so, never "0" as if it were measured', () => {
    render(<AgentCard row={rosa} now={0} onClose={() => undefined} />);
    const tokens = within(screen.getByRole("dialog")).getByRole("region", { name: "Tokens" });
    expect(tokens.textContent).toContain("No work tokens reported yet");
    expect(within(tokens).queryByText("Work today")).toBeNull();
  });

  it("Unapproved model in the numbers: the red chip goes next to its tokens", () => {
    const otto = {
      ...named("inbox-manager", "Otto", "Inbox Manager", { state: "idle" }),
      work: { ...QUIET, today: 30_000, models: [{ model: "claude-fable-5-2", today: 30_000 }] },
    };
    render(
      <AgentCard row={otto} now={0} onClose={() => undefined} modelRules={{ approvals: [], alerts: [] }} />,
    );
    const tokens = within(screen.getByRole("dialog")).getByRole("region", { name: "Tokens" });
    expect(within(tokens).getByText("Not approved: Fable 5.2").closest("li")?.textContent).toContain("30k");
  });
});

describe("work tokens on the Board (spec: Work tokens on the Board)", () => {
  it("Board row: Leo shows 1.2M under Work tokens today", () => {
    render(<BoardTab rows={[leo, rosa]} now={0} onSelect={() => undefined} />);
    const header = screen.getByRole("columnheader", { name: "Work tokens today" });
    expect(header).toBeDefined();
    expect(screen.getByRole("row", { name: /Leo/ }).textContent).toContain("1.2M");
    expect(screen.getByRole("row", { name: /Rosa/ }).textContent).toContain("Not reported");
  });
});

describe("quiet pages say so once (spec: polish-office-ux)", () => {
  it("Board: when nothing reports tokens, one note and a dash in each row, never 'Not reported' nine times", () => {
    const otto = named("inbox", "Otto", "Inbox manager", { state: "idle" });
    render(<BoardTab rows={[rosa, otto]} now={0} onSelect={() => undefined} />);
    expect(screen.getByText("Nothing has reported tokens yet.")).toBeDefined();
    expect(screen.queryByText("Not reported")).toBeNull();
  });

  it("Board: a free agent shows Free once, with a dash under Doing now", () => {
    render(<BoardTab rows={[rosa]} now={0} onSelect={() => undefined} />);
    const cells = within(screen.getByRole("row", { name: /Rosa/ })).getAllByRole("cell");
    expect(cells.filter((c) => c.textContent.includes("Free"))).toHaveLength(1);
    expect(cells[1]?.textContent).toBe("—");
  });

  it("Board: once someone reports, the agents who have not still say so", () => {
    render(<BoardTab rows={[leo, rosa]} now={0} onSelect={() => undefined} />);
    expect(screen.queryByText("Nothing has reported tokens yet.")).toBeNull();
    expect(screen.getByRole("row", { name: /Rosa/ }).textContent).toContain("Not reported");
  });

  it("Tokens: nothing reported and the fun budget off give one note each and dashes in the rows", () => {
    render(<TokensTab budget={{ on: false }} rows={[rosa]} />);
    expect(screen.getByRole("heading", { level: 2, name: "Tokens" })).toBeDefined();
    const work = screen.getByRole("region", { name: "Work tokens" });
    expect(within(work).getByText("Nothing has reported tokens yet.")).toBeDefined();
    expect(within(work).queryByText("Not reported")).toBeNull();
    expect(within(work).queryByText("Off")).toBeNull();
    expect(within(work).getByRole("row", { name: /Rosa/ }).textContent).toBe("Rosa———");
  });
});

describe("work tokens on the Tokens tab (spec: Work tokens on the Tokens tab)", () => {
  it("The whole team at once: a row per agent with today, this week and fun today, and a total", () => {
    render(<TokensTab budget={FUN_ON} work={WORK} rows={[leo, amara, rosa]} />);
    const section = screen.getByRole("region", { name: "Work tokens" });
    const table = within(section).getByRole("table");
    const leoRow = within(table).getByRole("row", { name: /Leo/ });
    expect(leoRow.textContent).toContain("1.2M");
    expect(leoRow.textContent).toContain("4.8M");
    expect(leoRow.textContent).toContain("1.9k / 10k");
    // Both columns say so, as the prototype draws it: one cell over both read as an empty "Today".
    expect(
      within(within(table).getByRole("row", { name: /Rosa/ })).getAllByText("Not reported"),
    ).toHaveLength(2);
    const total = within(table).getByRole("row", { name: /Whole team/ });
    expect(total.textContent).toContain("1.2M");
    expect(total.textContent).toContain("5.4M");
  });

  it("Cloud work counts too: the section says the logs come from your computers and the cloud", () => {
    render(<TokensTab budget={FUN_ON} work={WORK} rows={[leo]} />);
    const section = screen.getByRole("region", { name: "Work tokens" });
    expect(section.textContent).toContain("on your computers and in the cloud");
    expect(section.textContent).not.toContain("on this computer");
  });

  it("Fun budget off: work tokens still show, and the fun section says it is off", () => {
    render(<TokensTab budget={{ on: false }} work={WORK} rows={[leo]} />);
    expect(screen.getByRole("region", { name: "Work tokens" })).toBeDefined();
    expect(screen.getByText("The fun budget is off.")).toBeDefined();
  });

  it("the seven-day table gains a Work column", () => {
    render(<TokensTab budget={FUN_ON} work={WORK} rows={[leo]} />);
    const days = screen.getByRole("table", { name: "Last seven days" });
    expect(within(days).getByRole("columnheader", { name: "Work tokens" })).toBeDefined();
    expect(within(days).getAllByRole("row")[1]?.textContent).toContain("1.2M");
  });
});

describe("plan meters on the Tokens tab (spec: Plan meter with real numbers only)", () => {
  const at = (hour: number, minute = 0) => new Date(2026, 11, 7, hour, minute).getTime();
  const reading = {
    fiveHour: { usedPercent: 42, resetsAt: Math.floor(at(18) / 1000) },
    at: new Date(at(15, 10)).toISOString(),
  };

  it("A fresh reading: 42% with its bar, when it resets and how old it is", () => {
    render(
      <TokensTab budget={FUN_ON} work={WORK} rows={[leo]} plan={{ line: true, reading }} now={at(15, 13)} />,
    );
    const meter = screen.getByRole("meter", { name: "Plan: 5-hour limit" });
    expect(meter.getAttribute("aria-valuenow")).toBe("42");
    expect(meter.parentElement?.textContent).toContain("42%");
    expect(meter.parentElement?.textContent).toContain("From your terminal, as of 3:10 PM · resets 6:00 PM");
  });

  it("Only one limit reported: the weekly meter says unknown and has no bar", () => {
    render(
      <TokensTab budget={FUN_ON} work={WORK} rows={[leo]} plan={{ line: true, reading }} now={at(15, 13)} />,
    );
    expect(screen.queryByRole("meter", { name: "Plan: weekly limit" })).toBeNull();
    expect(screen.getByText("Plan: weekly limit").parentElement?.textContent).toContain("unknown");
  });

  it("No reading yet: both unknown, and where they fill in from", () => {
    render(<TokensTab budget={{ on: false }} rows={[]} />);
    const section = screen.getByRole("region", { name: "Work tokens" });
    expect(within(section).getAllByText("unknown")).toHaveLength(2);
    expect(within(section).getByText("Not reported by Claude Code yet")).toBeDefined();
    expect(
      within(section).getAllByText("Fills in from a terminal session with the office's status line."),
    ).toHaveLength(2);
  });
});

describe("a cloud-only day and the Fable row (spec thread-usage)", () => {
  const cloudSam = { ...named("generalist", "Sam", "Generalist", { state: "thinking", runsIn: "cloud" }) };
  const terminalLeo = { ...named("builder", "Leo", "Builder", { state: "thinking", runsIn: "terminal" }) };

  it("A cloud-only day: both limits say to open a terminal session", () => {
    render(<TokensTab budget={{ on: false }} rows={[cloudSam]} />);
    const section = screen.getByRole("region", { name: "Work tokens" });
    expect(within(section).getAllByText("Open a terminal session to read your plan limits")).toHaveLength(2);
  });

  it("a terminal session is open: the usual note, since a reading can still arrive", () => {
    render(<TokensTab budget={{ on: false }} rows={[cloudSam, terminalLeo]} />);
    const section = screen.getByRole("region", { name: "Work tokens" });
    expect(within(section).queryByText("Open a terminal session to read your plan limits")).toBeNull();
  });

  it("Fable limit not reported: a row with no bar; reported later: a bar and its percentage", () => {
    const { rerender } = render(<TokensTab budget={{ on: false }} rows={[]} />);
    expect(screen.queryByRole("meter", { name: "Plan: Weekly · Fable" })).toBeNull();
    const at = new Date(2026, 11, 7, 15, 10).getTime();
    const reading = {
      sevenDayFable: { usedPercent: 6, resetsAt: Math.floor(new Date(2026, 11, 10, 9).getTime() / 1000) },
      at: new Date(at).toISOString(),
    };
    rerender(
      <TokensTab budget={{ on: false }} rows={[]} plan={{ line: true, reading }} now={at + 3 * 60_000} />,
    );
    expect(screen.getByRole("meter", { name: "Plan: Weekly · Fable" }).getAttribute("aria-valuenow")).toBe(
      "6",
    );
  });
});

describe("the Control tower says whether the plan meter is on (spec: The office's status line)", () => {
  it("Saying yes: Plan meter: on", () => {
    render(<ControlTowerTab rows={[]} now={0} onSelect={() => undefined} plan={{ line: true }} />);
    expect(screen.getByText("Plan meter: on (status line)")).toBeDefined();
  });

  it("You already have one: Plan meter: off", () => {
    render(<ControlTowerTab rows={[]} now={0} onSelect={() => undefined} />);
    expect(screen.getByText("Plan meter: off")).toBeDefined();
  });
});

describe("Threads using the most on the Tokens tab (spec thread-usage)", () => {
  it("shows the list under the work tokens and opens an agent's card from a thread", () => {
    const onSelect = vi.fn();
    render(
      <TokensTab
        budget={{ on: false }}
        rows={[leo]}
        work={{
          ...WORK,
          threads: [{ sessionId: "s1", title: "Show tool effects", agentId: "builder", today: 5, week: 9 }],
        }}
        onSelect={onSelect}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Show tool effects/ }));
    expect(onSelect).toHaveBeenCalledWith("builder");
  });
});
