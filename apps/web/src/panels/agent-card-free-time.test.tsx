import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NO_FREE_TIME, type FreeTimeView } from "../office-model/index.ts";
import { named } from "../test-support/rows.ts";
import { AgentCard } from "./AgentCard.tsx";

const NOW = new Date(2026, 11, 26, 12, 0, 0).getTime();
const MIN = 60_000;
const iris = named("iris", "Iris", "Reviewer", { state: "idle" });
const view = (over: Partial<FreeTimeView> = {}): FreeTimeView => ({ ...NO_FREE_TIME, ...over });
const wants = [
  { agent: "iris", text: "A walk by the lake", at: NOW - 5 * MIN },
  { agent: "iris", text: "Someone to read with", at: NOW - 40 * MIN },
  { agent: "leo", text: "Not Iris's want", at: NOW },
];
const diary = [
  { agent: "iris", label: "Coffee with a view", count: 3, lastAt: NOW - 10 * MIN, favourite: true },
  { agent: "iris", label: "Counting ceiling tiles", count: 1, lastAt: NOW - 90 * MIN, favourite: false },
  { agent: "leo", label: "Not Iris's diary", count: 1, lastAt: NOW, favourite: false },
];

const show = (freeTime: FreeTimeView | undefined, extra: { on?: boolean; clear?: () => void } = {}) =>
  render(
    <AgentCard
      row={iris}
      now={NOW}
      onClose={() => undefined}
      {...(freeTime ? { freeTime, freeTimeOn: extra.on ?? true } : {})}
      {...(extra.clear ? { onClearDiary: extra.clear } : {})}
    />,
  );

describe("the agent card: wants and diary (local-free-time-choices)", () => {
  it("draws neither row for an office that sends nothing about free time", () => {
    show(undefined);
    expect(screen.queryByText("Wants")).toBeNull();
    expect(screen.queryByRole("button", { name: "Open Iris's diary" })).toBeNull();
  });

  it("lists only this agent's open wants, in its words, each with when it was said, above the diary link", () => {
    show(view({ wants }));
    const dd = screen.getByText("Wants").nextElementSibling as HTMLElement;
    const items = within(dd).getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual([
      expect.stringContaining("A walk by the lake"),
      expect.stringContaining("Someone to read with"),
    ]);
    expect(items[0]?.textContent).toMatch(/Said \d/);
    expect(screen.queryByText("Not Iris's want")).toBeNull();
    const labels = [...document.querySelectorAll("dt")].map((dt) => dt.textContent);
    expect(labels.indexOf("Doing now")).toBeLessThan(labels.indexOf("Wants"));
    expect(labels.indexOf("Wants")).toBeLessThan(labels.indexOf("Diary"));
  });

  it("marks a want the agent also asked the owner for", () => {
    show(
      view({
        wants,
        requests: [
          { id: "r1", agent: "iris", text: "a walk by the lake", state: "open", at: NOW, openedAt: NOW },
        ],
      }),
    );
    const items = within(screen.getByText("Wants").nextElementSibling as HTMLElement).getAllByRole(
      "listitem",
    );
    expect(items[0]?.textContent).toContain("· asked you");
    expect(items[1]?.textContent).not.toContain("asked you");
  });

  it("says in one quiet line when there are no open wants", () => {
    show(view());
    expect(screen.getByText("Nothing on the list right now")).toBeTruthy();
  });

  it("opens the diary in place with a star on repeats and how often, and closes it again", () => {
    show(view({ diary }));
    expect(screen.queryByRole("region", { name: "Iris's diary" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open Iris's diary" }));
    const panel = screen.getByRole("region", { name: "Iris's diary" });
    const rows = within(panel).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]?.textContent).toContain("Coffee with a view");
    expect(rows[0]?.textContent).toContain("3×");
    expect(within(rows[0] as HTMLElement).getByText("★")).toBeTruthy();
    expect(rows[0]?.textContent).toContain("Today");
    expect(within(rows[1] as HTMLElement).queryByText("★")).toBeNull();
    expect(screen.queryByText("Not Iris's diary")).toBeNull();
    expect(within(panel).queryByRole("button", { name: "Close diary" })).toBeNull(); // the link closes it
    fireEvent.click(screen.getByRole("button", { name: "Close Iris's diary" }));
    expect(screen.queryByRole("region", { name: "Iris's diary" })).toBeNull();
  });

  it("puts Clear diary below the rows, and the question below that, in the calm amber box", () => {
    show(view({ diary }), { clear: vi.fn() });
    fireEvent.click(screen.getByRole("button", { name: "Open Iris's diary" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear diary" }));
    const list = screen.getByRole("region", { name: "Iris's diary" }).querySelector("ul") as HTMLElement;
    const clear = screen.getByRole("button", { name: "Clear diary" });
    const ask = screen.getByRole("alertdialog");
    const after = (a: Element, b: Element) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING;
    expect(after(list, clear)).toBeTruthy();
    expect(after(clear, ask)).toBeTruthy();
    expect(ask.className).toContain("calm");
    expect(ask.textContent).toContain("It cannot be undone.");
  });

  it("says there is nothing yet for an empty diary and cannot clear it", () => {
    show(view());
    fireEvent.click(screen.getByRole("button", { name: "Open Iris's diary" }));
    expect(screen.getByText("Nothing here yet.")).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Clear diary" }).disabled).toBe(true);
  });

  it("asks once, inside the card, with focus on Keep it, and clears only after the owner confirms", () => {
    const clear = vi.fn();
    show(view({ diary }), { clear });
    fireEvent.click(screen.getByRole("button", { name: "Open Iris's diary" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear diary" }));
    const ask = screen.getByRole("alertdialog", { name: "Clear Iris's diary?" });
    expect(clear).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(within(ask).getByRole("button", { name: "Keep it" }));
    fireEvent.click(within(ask).getByRole("button", { name: "Keep it" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(clear).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Clear diary" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, clear it" }));
    expect(clear).toHaveBeenCalledWith("iris");
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("Escape closes the question and leaves the card open", () => {
    const onClose = vi.fn();
    render(
      <AgentCard
        row={iris}
        now={NOW}
        onClose={onClose}
        freeTime={view({ diary })}
        freeTimeOn
        onClearDiary={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open Iris's diary" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear diary" }));
    fireEvent.keyDown(screen.getByRole("button", { name: "Keep it" }), { key: "Escape" });
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("stays readable with free time off, and says it is not in use", () => {
    show(view({ wants, diary }), { on: false });
    expect(screen.getByText("A walk by the lake")).toBeTruthy();
    expect(screen.getAllByText("not in use").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Open Iris's diary" })).toBeTruthy();
  });
});
