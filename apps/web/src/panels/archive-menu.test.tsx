import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ArchiveMenu } from "./ArchiveMenu.tsx";
import type { ArchivedRow, PanelRow } from "../office-model/index.ts";

const NOW = Date.UTC(2026, 11, 19, 12);
const row = { key: "thread:s1", title: "Fix the thing", project: "parks-and-recs" } as PanelRow;
const archived: ArchivedRow[] = [{ row, reason: "quiet", at: NOW - 2 * 3_600_000 }];

describe("the Archive menu", () => {
  it("shows nothing when nothing is archived", () => {
    const { container } = render(<ArchiveMenu archived={[]} names={{}} now={NOW} />);
    expect(container.innerHTML).toBe("");
  });

  it("starts closed with its count, and opens to title, project, why and when", () => {
    render(<ArchiveMenu archived={archived} names={{}} now={NOW} />);
    const button = screen.getByRole("button", { name: /archive/i });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(button.textContent).toContain("1");
    fireEvent.click(button);
    expect(screen.getByText("Fix the thing")).toBeTruthy();
    expect(screen.getByText(/No news for 4 hours · Archived 2 h ago/)).toBeTruthy();
  });

  it("has no Clear or Dismiss buttons", () => {
    render(<ArchiveMenu archived={archived} names={{}} now={NOW} />);
    fireEvent.click(screen.getByRole("button", { name: /archive/i }));
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });
});
