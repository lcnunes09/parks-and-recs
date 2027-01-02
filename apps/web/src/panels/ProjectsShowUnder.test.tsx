import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { row } from "../test-support/rows.ts";
import { ProjectsTab } from "./ProjectsTab.tsx";

/*
 * "Show under" (spec: match-project-name-and-titles): the owner can show one project under another project's name, and
 * undo it from the card that now holds both. Nothing the agents report changes.
 */
const NOW = Date.UTC(2026, 11, 24, 12, 0);
const heard = [
  { name: "next-game", lastNoteAt: NOW - 60_000 },
  { name: "ng-cli", lastNoteAt: NOW - 120_000 },
];
const rows = [row("builder", "Builder", { state: "idle" })];

describe("ProjectsTab: show under", () => {
  it("offers the other projects, and sends the choice keyed by the office's own names", () => {
    const onShowUnder = vi.fn();
    render(<ProjectsTab rows={rows} heard={heard} now={NOW} onShowUnder={onShowUnder} />);

    fireEvent.change(screen.getByLabelText("Show ng-cli under"), { target: { value: "next-game" } });

    expect(onShowUnder).toHaveBeenCalledWith("ng-cli", "next-game");
  });

  it("never offers a project under itself", () => {
    render(<ProjectsTab rows={rows} heard={heard} now={NOW} onShowUnder={vi.fn()} />);

    const select = screen.getByLabelText<HTMLSelectElement>("Show ng-cli under");
    expect([...select.options].map((o) => o.value)).toEqual(["", "next-game"]);
  });

  it("renders paired Linked repos pills with individual Unlink buttons and aggregates grouped features", () => {
    const onShowUnder = vi.fn();
    render(
      <ProjectsTab
        rows={rows}
        heard={[...heard, { name: "promo-site", lastNoteAt: NOW - 180_000 }]}
        now={NOW}
        aliases={{ "ng-cli": "next-game", "promo-site": "next-game" }}
        onShowUnder={onShowUnder}
        features={[
          {
            project: "ng-cli",
            name: "cli-refresh",
            stage: "build",
            steps: [{ stage: "build", seen: true, teammate: "extra:nova", working: true }],
            working: ["extra:nova"],
            lastSeenAt: NOW - 60_000,
          },
        ]}
      />,
    );

    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["next-game"]);
    expect(screen.getByText("Linked repos (2)")).toBeDefined();
    expect(screen.getByText("cli-refresh")).toBeDefined();
    expect(screen.getByText("from ng-cli")).toBeDefined();
    expect(screen.getByText(/Nova working/)).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Unlink ng-cli from next-game" }));
    expect(onShowUnder).toHaveBeenCalledWith("ng-cli", "");
  });

  it("hides a project with an undo toast and restores it from Hidden projects", () => {
    const onSetHidden = vi.fn();
    const { rerender } = render(
      <ProjectsTab rows={rows} heard={heard} now={NOW} onSetHidden={onSetHidden} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Hide ng-cli from Projects" }));
    expect(onSetHidden).toHaveBeenCalledWith("ng-cli", true);
    expect(screen.getByRole("status").textContent).toContain('Hid "ng-cli"');

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onSetHidden).toHaveBeenLastCalledWith("ng-cli", false);

    rerender(
      <ProjectsTab rows={rows} heard={heard} now={NOW} hidden={["ng-cli"]} onSetHidden={onSetHidden} />,
    );
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["next-game"]);
    expect(screen.getByText("Hidden projects (1)")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Show ng-cli in Projects" }));
    expect(onSetHidden).toHaveBeenLastCalledWith("ng-cli", false);
  });

  it("hides from RenameForm, pauses the undo toast on hover/focus, and auto-dismisses it", () => {
    vi.useFakeTimers();
    try {
      const onSetHidden = vi.fn();
      const { rerender } = render(
        <ProjectsTab rows={rows} heard={heard} now={NOW} onRename={vi.fn()} onSetHidden={onSetHidden} />,
      );

      fireEvent.click(screen.getByRole("button", { name: "Hide ng-cli from Projects" }));
      expect(onSetHidden).toHaveBeenCalledWith("ng-cli", true);
      const toast = screen.getByRole("status");

      fireEvent.mouseEnter(toast);
      act(() => {
        vi.advanceTimersByTime(6_500);
      });
      expect(screen.getByRole("status")).toBeDefined();

      fireEvent.mouseLeave(toast);
      fireEvent.focus(toast);
      act(() => {
        vi.advanceTimersByTime(6_500);
      });
      expect(screen.getByRole("status")).toBeDefined();

      fireEvent.blur(toast);
      act(() => {
        vi.advanceTimersByTime(6_500);
      });
      expect(screen.queryByRole("status")).toBeNull();

      rerender(
        <ProjectsTab
          rows={rows}
          heard={heard}
          now={NOW}
          hidden={["next-game", "ng-cli"]}
          onSetHidden={onSetHidden}
        />,
      );
      expect(
        screen.getByText("All projects are hidden. Open Hidden projects below to bring one back."),
      ).toBeDefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not offer a project that holds others to be shown under another (no chains)", () => {
    render(
      <ProjectsTab
        rows={rows}
        heard={[...heard, { name: "third", lastNoteAt: NOW - 180_000 }]}
        now={NOW}
        aliases={{ "ng-cli": "next-game" }}
        onShowUnder={vi.fn()}
      />,
    );

    expect(screen.queryByLabelText("Show next-game under")).toBeNull();
    expect(screen.getByLabelText("Show third under")).toBeDefined();
  });

  it("points a refused rename ('taken') to showing the project under the one that has the name", () => {
    const onShowUnder = vi.fn();
    const { rerender } = render(
      <ProjectsTab rows={rows} heard={heard} now={NOW} onRename={vi.fn()} onShowUnder={onShowUnder} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Rename ng-cli" }));
    fireEvent.change(screen.getByLabelText("Name for ng-cli"), { target: { value: "next-game" } });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));
    rerender(
      <ProjectsTab
        rows={rows}
        heard={heard}
        now={NOW}
        onRename={vi.fn()}
        onShowUnder={onShowUnder}
        refused={{ project: "ng-cli", reason: "taken" }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Show ng-cli under next-game" }));

    expect(onShowUnder).toHaveBeenCalledWith("ng-cli", "next-game");
  });

  it("says why when the office kept things as they were", () => {
    render(
      <ProjectsTab
        rows={rows}
        heard={heard}
        now={NOW}
        onShowUnder={vi.fn()}
        showUnderRefused={{ project: "ng-cli", reason: "unknown-project" }}
      />,
    );

    expect(screen.getByRole("alert").textContent).toMatch(/does not know that project/);
  });

  it("has no choice when the page cannot reach the office", () => {
    render(<ProjectsTab rows={rows} heard={heard} now={NOW} />);

    expect(screen.queryByLabelText(/Show .* under/)).toBeNull();
  });
});
