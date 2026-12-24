import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { named } from "../test-support/rows.ts";
import { BoardTab } from "./BoardTab.tsx";

const NOW = Date.UTC(2026, 11, 23, 12, 0);
const card = {
  slug: "builder",
  name: "Builder",
  short: "Builds.",
  version: 2,
  mark: "Edited by you" as const,
  shared: true,
  recommended: 0,
  hasDefault: true,
  newerDefault: false,
  suggestions: 0,
};

const EDITING = {
  projects: [],
  result: undefined,
  onClearResult: () => undefined,
  onSave: () => undefined,
  onCreate: () => undefined,
  onReset: () => undefined,
};

describe("the Board's Details view (shared-agent-library)", () => {
  it("offers Details beside Threads and Teammates only when the office sends a library", () => {
    const { rerender } = render(
      <BoardTab
        rows={[named("builder", "Leo", "Builder", { state: "idle" })]}
        now={NOW}
        onSelect={() => undefined}
      />,
    );
    expect(screen.queryByRole("button", { name: "Details" })).toBeNull();
    rerender(
      <BoardTab
        rows={[named("builder", "Leo", "Builder", { state: "idle" })]}
        now={NOW}
        onSelect={() => undefined}
        details={{
          library: [card],
          open: undefined,
          onOpen: () => undefined,
          onClose: () => undefined,
          ...EDITING,
        }}
      />,
    );
    expect(screen.getByRole("button", { name: "Details" })).toBeTruthy();
  });

  it("shows the agent cards on Details and asks to open one on a press", () => {
    const onOpen = vi.fn();
    render(
      <BoardTab
        rows={[named("builder", "Leo", "Builder", { state: "idle" })]}
        now={NOW}
        onSelect={() => undefined}
        details={{ library: [card], open: undefined, onOpen, onClose: () => undefined, ...EDITING }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(screen.getByRole("button", { name: "Details" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Details for Builder" }));
    expect(onOpen).toHaveBeenCalledWith("builder");
  });
});
