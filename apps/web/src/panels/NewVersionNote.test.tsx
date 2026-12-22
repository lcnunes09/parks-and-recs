import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NewVersionNote } from "./NewVersionNote.tsx";

describe("the new-version note (say-when-pr-checks-unread)", () => {
  it("is a polite status that takes no focus, with a Reload button", () => {
    render(<NewVersionNote unsentChat={false} onReload={() => undefined} />);
    const note = screen.getByRole("status");
    expect(note.textContent).toContain("A new version is ready");
    expect(note.getAttribute("aria-live") ?? "polite").toBe("polite");
    expect(document.activeElement).toBe(document.body);
    expect(screen.getByRole("button", { name: "Reload" })).toBeDefined();
  });

  it("has no Dismiss and nothing reloads until Reload is pressed", () => {
    const onReload = vi.fn();
    render(<NewVersionNote unsentChat={false} onReload={onReload} />);
    expect(screen.queryByRole("button", { name: /dismiss/i })).toBeNull();
    expect(onReload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it("warns about an unsent chat message only while the Chat box has text", () => {
    const { rerender } = render(<NewVersionNote unsentChat={false} onReload={() => undefined} />);
    expect(screen.queryByText("Your unsent chat message will be lost.")).toBeNull();
    rerender(<NewVersionNote unsentChat onReload={() => undefined} />);
    expect(screen.getByText("Your unsent chat message will be lost.")).toBeDefined();
    rerender(<NewVersionNote unsentChat={false} onReload={() => undefined} />);
    expect(screen.queryByText(/unsent/)).toBeNull();
  });
});
