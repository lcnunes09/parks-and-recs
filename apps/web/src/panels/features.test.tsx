import { fireEvent, render, screen, within } from "@testing-library/react";
import type { FeatureView } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import { named } from "../test-support/rows.ts";
import { AgentCard } from "./AgentCard.tsx";
import { BoardTab } from "./BoardTab.tsx";
import { NeedsYouTray } from "./NeedsYouTray.tsx";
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

describe("Needs you: a stage waits for your approval (work-pipeline)", () => {
  it("lists who finished what, counts it, and sends your tap", () => {
    const onApprove = vi.fn();
    render(
      <NeedsYouTray rows={rows} now={NOW} onShow={noop} features={[waiting]} onApproveFeature={onApprove} />,
    );
    const list = screen.getByRole("list", { name: "Stages waiting for your approval" });
    expect(within(list).getByText("Iris finished the proposal for show-questions")).toBeDefined();
    expect(screen.getByRole("complementary", { name: "Needs you" }).className).toContain("waiting");

    fireEvent.click(within(list).getByRole("button", { name: "Approve the proposal" }));
    expect(onApprove).toHaveBeenCalledWith("parks-and-recs", "show-questions", "spec");
  });

  it("only says what waits when the window cannot send a tap", () => {
    render(<NeedsYouTray rows={rows} now={NOW} onShow={noop} features={[waiting]} />);
    expect(screen.queryByRole("button", { name: "Approve the proposal" })).toBeNull();
    expect(screen.getByText("Iris finished the proposal for show-questions")).toBeDefined();
  });

  it("stays calm when nothing waits, even with features moving", () => {
    render(<NeedsYouTray rows={rows} now={NOW} onShow={noop} features={[building, readyFeature]} />);
    expect(screen.getByText("Nothing needs you right now")).toBeDefined();
  });
});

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

  it("names the prototype and the test result in a tap", () => {
    const designed: FeatureView = {
      ...waiting,
      name: "dark-mode",
      stage: "design",
      steps: [{ stage: "design", seen: true, teammate: "spec-writer", working: false }],
      waiting: "design",
    };
    render(
      <NeedsYouTray rows={rows} now={NOW} onShow={noop} features={[designed]} onApproveFeature={noop} />,
    );
    expect(screen.getByText("Iris finished the prototype for dark-mode")).toBeDefined();
    expect(screen.getByRole("button", { name: "Approve the prototype" })).toBeDefined();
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
