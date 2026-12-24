import { fireEvent, render, screen } from "@testing-library/react";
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

  it("merges two projects into one card, says what is also shown there, and undoes it", () => {
    const onShowUnder = vi.fn();
    render(
      <ProjectsTab
        rows={rows}
        heard={heard}
        now={NOW}
        aliases={{ "ng-cli": "next-game" }}
        onShowUnder={onShowUnder}
      />,
    );

    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["next-game"]);
    expect(screen.getByText(/Also shown here: ng-cli/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Undo showing ng-cli here" }));

    expect(onShowUnder).toHaveBeenCalledWith("ng-cli", "");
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
