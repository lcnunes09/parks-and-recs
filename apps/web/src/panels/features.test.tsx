import { fireEvent, render, screen, within } from "@testing-library/react";
import type { FeatureView } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import { named, row } from "../test-support/rows.ts";
import { AgentCard } from "./AgentCard.tsx";
import { BoardTab } from "./BoardTab.tsx";
import { ProjectsTab } from "./ProjectsTab.tsx";

const NOW = Date.UTC(2026, 11, 7, 17, 30);
const noop = () => undefined;
const iris = named("spec-writer", "Iris", "Spec writer", { state: "idle", project: "parks-and-recs" });
const leo = named("builder", "Leo", "Builder", { state: "idle", project: "parks-and-recs" });
const rows = [iris, leo];

const steps = (spec: boolean, build: boolean) =>
  [
    { stage: "spec" as const, seen: spec, ...(spec ? { teammate: "spec-writer" } : {}), working: false },
    { stage: "build" as const, seen: build, ...(build ? { teammate: "builder" } : {}), working: build },
    { stage: "review" as const, seen: false, working: false },
    { stage: "qa" as const, seen: false, working: false },
    { stage: "ship" as const, seen: false, working: false },
  ] as const;

const waiting: FeatureView = {
  project: "parks-and-recs",
  name: "show-questions",
  stage: "spec",
  steps: steps(true, false),
  working: [],
  waiting: "spec",
  lastSeenAt: 0,
};
const readyFeature: FeatureView = {
  project: "parks-and-recs",
  name: "refresh-hero",
  stage: "spec",
  steps: steps(true, false),
  working: [],
  readyFor: "build",
  lastSeenAt: 0,
};
const building: FeatureView = {
  project: "parks-and-recs",
  name: "login",
  stage: "build",
  steps: steps(true, true),
  working: ["builder"],
  lastSeenAt: 0,
};

describe("Board: the Features table", () => {
  it("shows each feature with its four steps and what it waits on", () => {
    render(<BoardTab rows={rows} now={NOW} onSelect={noop} features={[waiting, readyFeature, building]} />);
    const features = document.querySelector("table.features") as HTMLElement;
    const rowOf = (name: string) =>
      within(features).getByRole("rowheader", { name }).closest("tr") as HTMLElement;
    expect(within(rowOf("show-questions")).getByText("Iris done")).toBeDefined();
    expect(within(rowOf("show-questions")).getByText("Waiting for your OK")).toBeDefined();
    expect(within(rowOf("refresh-hero")).getAllByText("Ready for Leo")).toHaveLength(2);
    expect(within(rowOf("login")).getByText("Leo working")).toBeDefined();
  });

  it("says how a feature appears when there are none", () => {
    render(<BoardTab rows={rows} now={NOW} onSelect={noop} />);
    expect(screen.getByText(/No features yet/)).toBeDefined();
  });
});

const quickFix: FeatureView = {
  project: "parks-and-recs",
  name: "typo-fix",
  stage: "build",
  steps: [
    { stage: "build", seen: true, teammate: "builder", working: false },
    { stage: "review", seen: false, working: false },
    { stage: "ship", seen: false, working: false },
  ],
  working: [],
  waitingFor: "review",
  lastSeenAt: 0,
};

describe("Rows with their own chain (seat-threads-by-role)", () => {
  it("lists only the steps a quick fix has, in a project's card", () => {
    render(<ProjectsTab rows={rows} features={[quickFix]} />);
    const list = screen.getByRole("list", { name: "Features" });
    expect(within(list).getByText("Build: Leo done")).toBeDefined();
    expect(within(list).getByText("Review: Not yet")).toBeDefined();
    expect(within(list).queryByText(/^Spec:/)).toBeNull();
    expect(within(list).queryByText(/^QA:/)).toBeNull();
  });

  it("leaves a step the row does not have empty on the Board, and says who it waits for", () => {
    render(<BoardTab rows={rows} now={NOW} onSelect={noop} features={[quickFix]} />);
    const features = document.querySelector("table.features") as HTMLElement;
    const row = within(features).getByRole("rowheader", { name: "typo-fix" }).closest("tr") as HTMLElement;
    expect(within(row).getByText("Leo done")).toBeDefined();
    expect(within(row).getByText("Waiting for a Reviewer")).toBeDefined();
    expect(within(row).getAllByText("Not yet")).toHaveLength(2);
  });
});

describe("Projects: each project's features", () => {
  it("lists a project's features under it, with their steps in words", () => {
    render(<ProjectsTab rows={rows} features={[waiting]} />);
    const list = screen.getByRole("list", { name: "Features" });
    expect(within(list).getByText("show-questions")).toBeDefined();
    expect(within(list).getByText("Spec: Iris done")).toBeDefined();
    expect(within(list).getByText("Build: Not yet")).toBeDefined();
  });
});

describe("The card: the feature and naming one", () => {
  it("shows the feature a teammate works on", () => {
    render(
      <AgentCard row={{ ...leo, state: "thinking", feature: "show-questions" }} now={NOW} onClose={noop} />,
    );
    expect(within(screen.getByRole("dialog")).getByText("show-questions")).toBeDefined();
  });

  it("lets you name a thread that has none, in plain letters, numbers and dashes", () => {
    const onName = vi.fn();
    render(<AgentCard row={{ ...leo, state: "thinking" }} now={NOW} onClose={noop} onNameFeature={onName} />);
    const input = screen.getByLabelText("Name its feature");
    fireEvent.change(input, { target: { value: "Inbox Zero" } });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(onName).toHaveBeenCalledWith("builder", "inbox-zero");
  });

  it("will not save a name with other characters", () => {
    render(<AgentCard row={{ ...leo, state: "thinking" }} now={NOW} onClose={noop} onNameFeature={noop} />);
    fireEvent.change(screen.getByLabelText("Name its feature"), { target: { value: "a/b!" } });
    expect(screen.getByRole("button", { name: "Save name" }).hasAttribute("disabled")).toBe(true);
  });
});

describe("pull request line on Board (show-pull-request-health)", () => {
  const withPr = (pullRequest?: string) =>
    row("builder", "Builder", { state: "thinking", ...(pullRequest !== undefined ? { pullRequest } : {}) });
  const health = new Map([["o/r#243", "ready" as const]]);

  it("shows the badge and the status under what the agent is doing now", () => {
    const { container } = render(
      <BoardTab rows={[withPr("o/r#243")]} now={NOW} onSelect={noop} pullRequestHealth={health} />,
    );
    const cell = container.querySelector('td[data-label="Doing now"]') as HTMLElement;
    const line = cell.querySelector(".pr-line") as HTMLElement;
    expect(line.textContent).toContain("PR 243");
    expect(line.textContent).toContain("Ready to merge");
    expect(line.querySelector("a")?.getAttribute("href")).toBe("https://github.com/o/r/pull/243");
  });

  it("shows Checks running on the card, with its age only when the reading is behind", () => {
    const running = new Map([["o/r#243", "running" as const]]);
    const fresh = render(
      <BoardTab rows={[withPr("o/r#243")]} now={NOW} onSelect={noop} pullRequestHealth={running} />,
    );
    expect(fresh.container.querySelector(".pr-chip")?.textContent).toBe("Checks running");
    fresh.unmount();
    const behind = render(
      <BoardTab
        rows={[withPr("o/r#243")]}
        now={NOW}
        onSelect={noop}
        pullRequestHealth={running}
        pullRequestReadAt={new Map([["o/r#243", NOW - 8 * 60_000]])}
      />,
    );
    expect(behind.container.querySelector(".pr-chip")?.textContent).toBe("Checks running · read 8 min ago");
  });

  it("shows the badge alone when no status is known, and no line without a pull request", () => {
    const badge = render(<BoardTab rows={[withPr("o/r#243")]} now={NOW} onSelect={noop} />);
    expect(badge.container.querySelector(".pr-line")).not.toBeNull();
    expect(badge.container.querySelector(".pr-chip")).toBeNull();
    badge.unmount();
    const none = render(<BoardTab rows={[withPr()]} now={NOW} onSelect={noop} pullRequestHealth={health} />);
    expect(none.container.querySelector(".pr-line")).toBeNull();
  });
});

describe("Checks not read on Board (say-when-pr-checks-unread)", () => {
  const unread = (key: string) => (key === "o/r#243" ? ("read-failed" as const) : undefined);
  const withPr = row("builder", "Builder", { state: "thinking", pullRequest: "o/r#243" });

  it("shows the quiet line under Doing now, in the place a chip would be", () => {
    const { container } = render(
      <BoardTab rows={[withPr]} now={NOW} onSelect={noop} pullRequestUnread={unread} />,
    );
    const cell = container.querySelector('td[data-label="Doing now"]') as HTMLElement;
    expect(cell.querySelector(".pr-line .pr-unread")?.textContent).toBe("Checks not read");
  });

  it("shows nothing for a pull request with a status, or none unread", () => {
    const ready = render(
      <BoardTab
        rows={[withPr]}
        now={NOW}
        onSelect={noop}
        pullRequestHealth={new Map([["o/r#243", "ready" as const]])}
        pullRequestUnread={unread}
      />,
    );
    expect(ready.container.querySelector(".pr-unread")).toBeNull();
    ready.unmount();
    const none = render(<BoardTab rows={[withPr]} now={NOW} onSelect={noop} />);
    expect(none.container.querySelector(".pr-unread")).toBeNull();
  });
});

describe("one line per pull request on Board (show-one-line-per-pull-request)", () => {
  const two = row("builder", "Builder", {
    state: "thinking",
    pullRequest: "o/r#247",
    pullRequests: ["o/r#246", "o/r#247"],
  });
  const health = new Map([
    ["o/r#246", "ready" as const],
    ["o/r#247", "failing" as const],
  ]);

  it("shows the same lines in the same order under what the agent is doing now", () => {
    const { container } = render(
      <BoardTab rows={[two]} now={NOW} onSelect={noop} pullRequestHealth={health} />,
    );
    const cell = container.querySelector('td[data-label="Doing now"]') as HTMLElement;
    const lines = [...cell.querySelectorAll(".pr-line")];
    expect(lines.map((l) => l.querySelector("a")?.textContent)).toEqual(["PR 247", "PR 246"]);
    expect(lines.map((l) => l.querySelector(".pr-chip")?.textContent)).toEqual([
      "Checks failing",
      "Ready to merge",
    ]);
  });

  it("folds an ended pull request away, and keeps one line for a thread with one", () => {
    const facts = new Map([["o/r#246", { state: "merged" as const }]]);
    const { container } = render(
      <BoardTab rows={[two]} now={NOW} onSelect={noop} pullRequestFacts={facts} pullRequestHealth={health} />,
    );
    expect(container.querySelectorAll(".pr-line")).toHaveLength(1);
    expect(screen.getByRole("button", { name: /Show 1 merged pull request/ })).toBeTruthy();
  });
});
