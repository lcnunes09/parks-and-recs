import { fireEvent, render, screen, within } from "@testing-library/react";
import type { LibraryHistoryEntry } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import { AgentHistory } from "./AgentHistory.tsx";

const NOW = new Date(2026, 11, 23, 12, 0).getTime();
const entry = (over: Partial<LibraryHistoryEntry> = {}, withDate = true): LibraryHistoryEntry => ({
  version: 3,
  label: "Edited by you",
  short: "Builds well.",
  rules: "## Role\nYou build.\nTest first.",
  ...(withDate ? { changedAt: new Date(2026, 11, 23, 9, 12).getTime() } : {}),
  ...over,
});

function show(over: Partial<React.ComponentProps<typeof AgentHistory>> = {}) {
  const props: React.ComponentProps<typeof AgentHistory> = {
    versions: [entry(), entry({ version: 2, label: "Default", rules: "## Role\nYou build." }, false)],
    currentRules: "## Role\nYou build.\nTest first.",
    now: NOW,
    onRestore: () => undefined,
    onBack: () => undefined,
    onClose: () => undefined,
    ...over,
  };
  return render(<AgentHistory {...props} />);
}

describe("the kept versions of an agent (shared-agent-library)", () => {
  it("lists each version as a boxed row with a large number, where it came from and when", () => {
    show();
    const [first, second] = screen.getAllByRole("listitem");
    expect(within(first as HTMLElement).getByText("v3")).toBeTruthy();
    expect(within(first as HTMLElement).getByText("Edited by you")).toBeTruthy();
    expect(within(first as HTMLElement).getByText("Today 09:12")).toBeTruthy();
    expect(within(second as HTMLElement).getByText("v2")).toBeTruthy();
    expect(within(second as HTMLElement).getByText("Default")).toBeTruthy();
  });

  it("marks the newest version as current, with only that pill: no Compare, no Restore", () => {
    show();
    const [first, second] = screen.getAllByRole("listitem");
    expect(first?.className).toContain("current");
    expect(within(first as HTMLElement).getByText("Current")).toBeTruthy();
    expect(within(first as HTMLElement).queryByRole("button")).toBeNull();
    expect(within(second as HTMLElement).getByRole("button", { name: "Restore" })).toBeTruthy();
    expect(within(second as HTMLElement).getByRole("button", { name: "Compare" })).toBeTruthy();
  });

  it("restores at once, with no question, and hands over the whole entry", () => {
    const onRestore = vi.fn();
    show({ onRestore });
    fireEvent.click(screen.getByRole("button", { name: "Restore" }));
    expect(onRestore).toHaveBeenCalledWith(expect.objectContaining({ version: 2 }));
  });

  it("compares with only the changed lines, marked − and +, under a plain heading", () => {
    show({
      versions: [entry(), entry({ version: 2, rules: "## Role\n<b>You</b> build." })],
    });
    const second = screen.getAllByRole("listitem")[1] as HTMLElement;
    fireEvent.click(within(second).getByRole("button", { name: "Compare" }));
    expect(within(second).getByText("Version 2 compared with the current version")).toBeTruthy();
    expect(within(second).getByText("<b>You</b> build.")).toBeTruthy();
    expect(second.querySelector(".agent-diff b")).toBeNull();
    expect(within(second).getByText("You build.")).toBeTruthy();
    expect(within(second).queryByText("## Role")).toBeNull();
    expect(second.querySelectorAll(".agent-diff-line")).toHaveLength(3);
    fireEvent.click(within(second).getByRole("button", { name: "Hide" }));
    expect(within(second).queryByText("<b>You</b> build.")).toBeNull();
  });

  it("says a text that is too long to line up is too long to compare", () => {
    show({
      versions: [entry(), entry({ version: 2, rules: "\n".repeat(5000) })],
    });
    fireEvent.click(
      within(screen.getAllByRole("listitem")[1] as HTMLElement).getByRole("button", { name: "Compare" }),
    );
    expect(screen.getByText("Too long to compare here.")).toBeTruthy();
  });

  it("says when nothing differs, and says when nothing is kept", () => {
    const { rerender } = show({
      versions: [entry(), entry({ version: 2, label: "Restored from v1" })],
    });
    fireEvent.click(
      within(screen.getAllByRole("listitem")[1] as HTMLElement).getByRole("button", { name: "Compare" }),
    );
    expect(screen.getByText("The same words as now.")).toBeTruthy();
    rerender(
      <AgentHistory
        versions={[]}
        currentRules=""
        now={NOW}
        onRestore={() => undefined}
        onBack={() => undefined}
        onClose={() => undefined}
      />,
    );
    expect(screen.getByText("No versions kept yet.")).toBeTruthy();
  });

  it("keeps Use the default on the left of the foot, and Back and Close on the right", () => {
    const onBack = vi.fn();
    const onClose = vi.fn();
    const onUseDefault = vi.fn();
    show({ onBack, onClose, onUseDefault });
    const foot = document.querySelector(".agent-history-foot") as HTMLElement;
    expect(
      within(foot)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Use the default", "Back", "Close"]);
    fireEvent.click(within(foot).getByRole("button", { name: "Use the default" }));
    fireEvent.click(within(foot).getByRole("button", { name: "Back" }));
    fireEvent.click(within(foot).getByRole("button", { name: "Close" }));
    expect([onUseDefault, onBack, onClose].map((f) => f.mock.calls.length)).toEqual([1, 1, 1]);
  });

  it("offers no Use the default when the agent has none, and shows a notice and a refusal", () => {
    show({ notice: "Saved as version 4 with version 2's words.", refusal: "That version is not kept." });
    expect(screen.queryByRole("button", { name: "Use the default" })).toBeNull();
    expect(screen.getByRole("status").textContent).toContain("Saved as version 4");
    expect(screen.getByRole("alert").textContent).toBe("That version is not kept.");
  });
});
