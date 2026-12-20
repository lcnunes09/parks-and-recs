import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ThreadBoard, WaitingThread } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import { CEO_LOOK } from "../office-model/index.ts";
import { named } from "../test-support/rows.ts";
import { NoDeskLabel } from "./NoDeskLabel.tsx";
import { ThreadsPanel, type ThreadsPanelProps } from "./ThreadsPanel.tsx";

/** show-working-threads-without-desk: how the Threads panel and the room show a thread that has no desk. */

const NOW = Date.UTC(2026, 11, 20, 12, 0);
const MIN = 60_000;
const leo = named("builder", "Leo", "Builder", { state: "thinking" });

/** A thread in line; `drop` names facts it has not reported (never set to undefined). */
const inLine = (
  over: Partial<WaitingThread> = {},
  drop: readonly (keyof WaitingThread)[] = [],
): WaitingThread => {
  const thread: Record<string, unknown> = {
    sessionId: "w1",
    project: "parks-and-recs",
    sessionName: "Builder: Show it",
    skill: "builder",
    since: NOW - 14 * MIN,
    lastHeardAt: NOW - MIN,
    state: "thinking",
    worked: true,
    runsIn: "cloud",
    model: "claude-sonnet-5-5",
    ...over,
  };
  return Object.fromEntries(
    Object.entries(thread).filter(([key]) => !drop.includes(key as keyof WaitingThread)),
  ) as unknown as WaitingThread;
};

function renderPanel(...waiting: WaitingThread[]) {
  const threads: ThreadBoard = { lone: [], waiting };
  const props: ThreadsPanelProps = {
    rows: [leo],
    features: [],
    threads,
    names: {},
    now: NOW,
    count: 0,
    onSelect: () => undefined,
    onOpenYou: () => undefined,
    ceoLook: CEO_LOOK,
  };
  return render(<ThreadsPanel {...props} />);
}

describe("a row with no desk", () => {
  it("says Working · no desk yet and never Waiting", () => {
    renderPanel(inLine());
    expect(screen.getByText("Working · no desk yet")).toBeTruthy();
    expect(screen.queryByText(/Waiting/)).toBeNull();
  });

  it("draws a dashed portrait with a text name, the role, the note and the chips", () => {
    renderPanel(inLine());
    const row = screen.getByText("Working · no desk yet").closest("article") as HTMLElement;
    expect(within(row).getByRole("img", { name: "No teammate seated yet" })).toBeTruthy();
    expect(within(row).getByText("Builder")).toBeTruthy();
    expect(within(row).getByText("In the cloud")).toBeTruthy();
    expect(within(row).getByText("Sonnet 5.5")).toBeTruthy();
    expect(within(row).getByText("It takes a seat when one frees up. Its work is not paused.")).toBeTruthy();
  });

  it("draws the stage bar of its role", () => {
    renderPanel(inLine());
    const steps = screen.getByRole("list", { name: "Steps of Show it" });
    expect(
      within(steps)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual(["Build"]);
  });

  it("leaves out the cloud mark and the model when they are not known", () => {
    renderPanel(inLine({}, ["runsIn", "model"]));
    expect(screen.queryByText("In the cloud")).toBeNull();
    expect(screen.queryByText(/Sonnet/)).toBeNull();
  });

  it("says Has an answer for you · no desk yet for a reply", () => {
    renderPanel(inLine({ state: "replied" }));
    expect(screen.getByText("Has an answer for you · no desk yet")).toBeTruthy();
  });

  it("keeps Waiting, the minutes and the place in line for a thread that has not worked", () => {
    renderPanel(inLine({ state: "idle" }, ["worked"]));
    expect(screen.getByText("Waiting 14 min for a Builder · first in line")).toBeTruthy();
  });

  it("marks a row with no title as needing a fix: yellow, dashed, with a triangle", () => {
    renderPanel(inLine({}, ["sessionName"]));
    const warning = screen.getByText("Needs fixing: no title");
    expect(warning.textContent).toContain("Needs fixing: no title");
    const row = warning.closest("article") as HTMLElement;
    expect(row.classList.contains("fix")).toBe(true);
    expect(row.querySelector(".fix-mark")).not.toBeNull();
  });

  it("shows a row that has a title with no warning", () => {
    renderPanel(inLine());
    expect(screen.queryByText(/Needs fixing/)).toBeNull();
  });
});

describe("the label in the room", () => {
  it("says how many work without a desk", () => {
    render(<NoDeskLabel count={2} onOpen={() => undefined} />);
    expect(screen.getByRole("button", { name: "2 working, no desk yet" })).toBeTruthy();
  });

  it("is not there at zero", () => {
    const { container } = render(<NoDeskLabel count={0} onOpen={() => undefined} />);
    expect(container.firstChild).toBeNull();
  });

  it("opens the Threads panel when pressed", () => {
    const open = vi.fn();
    render(<NoDeskLabel count={1} onOpen={open} />);
    fireEvent.click(screen.getByRole("button"));
    expect(open).toHaveBeenCalledTimes(1);
  });
});
