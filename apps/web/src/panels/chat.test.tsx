import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ChatLine } from "../office-model/chat/work-line.ts";
import { named } from "../test-support/rows.ts";
import { ChatSection } from "./ChatSection.tsx";

const rows = [
  named("builder", "Leo", "Builder", { state: "idle" }),
  named("qa", "Priya", "QA tester", { state: "idle" }),
];
const AT = Date.UTC(2026, 11, 5, 17, 42);
const chat: ChatLine[] = [
  { at: AT, from: "builder", to: "qa", text: "Over to you, Priya", kind: "work", project: "parks" },
  { at: AT, from: "qa", text: "This coffee is doing its job.", kind: "social" },
];

describe("ChatSection", () => {
  it("lists who said what, to whom, and the project", () => {
    render(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} />);

    const lines = screen.getAllByRole("listitem");
    expect(lines).toHaveLength(2);
    expect(lines[0]?.textContent).toContain("Leo → Priya");
    expect(lines[0]?.textContent).toContain("Over to you, Priya");
    expect(lines[0]?.textContent).toContain("parks");
    expect(lines[1]?.textContent).toContain("Priya");
  });

  it("Filtering to work: shows only work lines, and back to all", () => {
    render(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Work" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Work" }).getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "Social" }));
    expect(screen.getByText("This coffee is doing its job.")).toBeTruthy();
    expect(screen.queryByText("Over to you, Priya")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("folds on its header, and says so when nothing was said yet", () => {
    const toggle = vi.fn();
    const { rerender } = render(<ChatSection rows={rows} chat={[]} open onToggle={toggle} />);
    expect(screen.getByText("Nothing said yet.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Chat/ }));
    expect(toggle).toHaveBeenCalledOnce();

    rerender(<ChatSection rows={rows} chat={chat} open={false} onToggle={toggle} />);
    expect(screen.queryByRole("listitem")).toBeNull();
  });
});
