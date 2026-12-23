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
    ...over,
  };
  return render(<AgentHistory {...props} />);
}

describe("the kept versions of an agent (shared-agent-library)", () => {
  it("lists each version with its number, where it came from and when", () => {
    show();
    const [first, second] = screen.getAllByRole("listitem");
    expect(within(first as HTMLElement).getByText("v3 · Edited by you · Today 09:12")).toBeTruthy();
    expect(within(second as HTMLElement).getByText("v2 · Default")).toBeTruthy();
  });

  it("marks the newest version as the current one and offers no Restore on it", () => {
    show();
    const [first, second] = screen.getAllByRole("listitem");
    expect(within(first as HTMLElement).getByText("Current")).toBeTruthy();
    expect(within(first as HTMLElement).queryByRole("button", { name: "Restore" })).toBeNull();
    expect(within(second as HTMLElement).getByRole("button", { name: "Restore" })).toBeTruthy();
  });

  it("restores at once, with no question, and tells which version", () => {
    const onRestore = vi.fn();
    show({ onRestore });
    fireEvent.click(screen.getByRole("button", { name: "Restore" }));
    expect(onRestore).toHaveBeenCalledWith(2);
  });

  it("compares a version with the current words, line by line, as plain text", () => {
    show({
      versions: [entry(), entry({ version: 2, rules: "## Role\n<b>You</b> build." })],
    });
    const second = screen.getAllByRole("listitem")[1] as HTMLElement;
    fireEvent.click(within(second).getByRole("button", { name: "Compare" }));
    expect(within(second).getByText("<b>You</b> build.")).toBeTruthy();
    expect(second.querySelector(".agent-diff b")).toBeNull();
    expect(within(second).getByText("You build.")).toBeTruthy();
    expect(within(second).getAllByText(/^Removed:|^Added:/)).toHaveLength(3);
    fireEvent.click(within(second).getByRole("button", { name: "Hide" }));
    expect(within(second).queryByText("<b>You</b> build.")).toBeNull();
  });

  it("says when nothing differs, goes back, and says when nothing is kept", () => {
    const onBack = vi.fn();
    const { rerender } = show({
      onBack,
      versions: [entry(), entry({ version: 2, label: "Restored from v1" })],
    });
    fireEvent.click(
      within(screen.getAllByRole("listitem")[1] as HTMLElement).getByRole("button", { name: "Compare" }),
    );
    expect(screen.getByText("The same words as now.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalled();
    rerender(
      <AgentHistory versions={[]} currentRules="" now={NOW} onRestore={() => undefined} onBack={onBack} />,
    );
    expect(screen.getByText("No versions kept yet.")).toBeTruthy();
  });
});
