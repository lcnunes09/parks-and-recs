import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { row } from "../test-support/rows.ts";
import { ProjectsTab } from "./ProjectsTab.tsx";

const NOW = Date.UTC(2026, 11, 7, 12, 0);
const heard = [
  { name: "parks-and-recs", lastNoteAt: NOW - 60_000 },
  { name: "unknown", lastNoteAt: NOW - 120_000 },
];
const rows = [row("builder", "Builder", { state: "idle" })];

describe("ProjectsTab: work that is not code and renaming (spec: tidy-office-panels)", () => {
  it("shows work with no project name as 'Other work', never 'unknown'", () => {
    render(<ProjectsTab rows={rows} heard={heard} now={NOW} />);

    expect(screen.getByRole("heading", { level: 3, name: "Other work" })).toBeDefined();
    expect(screen.queryByText("unknown")).toBeNull();
  });

  it("shows the name you gave a project, and lets you rename it, keyed by the office's own name", () => {
    const onRename = vi.fn();
    render(<ProjectsTab rows={rows} heard={heard} now={NOW} names={{}} onRename={onRename} />);

    fireEvent.click(screen.getByRole("button", { name: "Rename Other work" }));
    fireEvent.change(screen.getByLabelText("Name for Other work"), { target: { value: "Taxes" } });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));

    expect(onRename).toHaveBeenCalledWith("unknown", "Taxes");
  });

  it("shows your own name on the card and offers to go back to the office's name", () => {
    const onRename = vi.fn();
    render(
      <ProjectsTab rows={rows} heard={heard} now={NOW} names={{ unknown: "Taxes" }} onRename={onRename} />,
    );

    expect(screen.getByRole("heading", { level: 3, name: "Taxes" })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Rename Taxes" }));
    fireEvent.click(screen.getByRole("button", { name: "Use the office's name" }));

    expect(onRename).toHaveBeenCalledWith("unknown", "");
  });

  it("says why when the office kept the old name", () => {
    render(
      <ProjectsTab
        rows={rows}
        heard={heard}
        now={NOW}
        names={{}}
        onRename={vi.fn()}
        refused={{ project: "unknown", reason: "taken" }}
      />,
    );

    expect(screen.getByRole("alert").textContent).toBe("Another project already has that name.");
  });

  it("has no Rename button when the page cannot reach the office", () => {
    render(<ProjectsTab rows={rows} heard={heard} now={NOW} />);

    expect(screen.queryByRole("button", { name: /Rename/ })).toBeNull();
  });
});
