import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ChatLine } from "@parks-and-recs/core";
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

  it("shows the project as a small quiet tag in the small print, not as a big chip", () => {
    render(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} />);

    const small = screen.getAllByRole("listitem")[0]?.querySelector("small");
    expect(small?.querySelector(".chat-project")?.textContent).toBe("parks");
    expect(small?.querySelector(".project")).toBeNull();
  });

  it('Starting in the cloud: says "in the cloud" in the small print of cloud work only', () => {
    const cloudLine: ChatLine = { at: AT, from: "builder", text: "Reading files", kind: "work", cloud: true };
    render(<ChatSection rows={rows} chat={[cloudLine, ...chat]} open onToggle={vi.fn()} />);

    const [cloud, local] = screen.getAllByRole("listitem");
    expect(cloud?.querySelector("small")?.textContent).toContain("in the cloud");
    expect(local?.querySelector("small")?.textContent).not.toContain("in the cloud");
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

  it("A log of office life: a life line shows under Social as a quiet log line, never as speech", () => {
    const went: ChatLine = { at: AT, from: "qa", text: "Priya went to the café", kind: "life" };
    render(<ChatSection rows={rows} chat={[...chat, went]} open onToggle={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Social" }));
    const line = screen.getByText("Priya went to the café");
    expect(line.className).toBe("life");
    expect(line.closest("li")?.textContent).not.toContain("fun tokens");
    fireEvent.click(screen.getByRole("button", { name: "Work" }));
    expect(screen.queryByText("Priya went to the café")).toBeNull();
  });

  it("Two spots at once: shows each conversation's lines together under its place", () => {
    const talk = (at: number, from: string, text: string, conversation: string, place: string): ChatLine => ({
      at,
      from,
      text,
      kind: "social",
      conversation,
      place,
    });
    const lines = [
      talk(AT, "builder", "Oat milk or regular today?", "cafe-1", "the café"),
      talk(AT, "qa", "Best of three?", "games-2", "the game corner"),
      talk(AT, "qa", "Oat. I'm being good this week.", "cafe-1", "the café"),
    ];
    render(<ChatSection rows={rows} chat={lines} open onToggle={vi.fn()} />);

    const cafe = screen.getByRole("group", { name: "at the café" });
    expect(
      within(cafe)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual([
      expect.stringContaining("Oat milk or regular today?"),
      expect.stringContaining("Oat. I'm being good this week."),
    ]);
    expect(
      within(screen.getByRole("group", { name: "at the game corner" })).getByText("Best of three?"),
    ).toBeTruthy();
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

  describe("follows the newest line (tidy-office-panels)", () => {
    /** jsdom has no layout: give the scrolling section a fixed size, a tall content and a scroll position. */
    function sized(section: HTMLElement, scrollTop: number): void {
      Object.defineProperty(section, "clientHeight", { configurable: true, value: 200 });
      Object.defineProperty(section, "scrollHeight", { configurable: true, value: 1000 });
      section.scrollTop = scrollTop;
      fireEvent.scroll(section);
    }
    const more = (n: number): ChatLine[] =>
      Array.from({ length: n }, (_, i) => ({
        at: AT + i + 1,
        from: "builder",
        text: `Line ${String(i)}`,
        kind: "work",
      }));

    it("Following along: at the bottom, a new line scrolls into view", () => {
      const { rerender } = render(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} />);
      const section = screen.getByRole("region", { name: "Office chat" });
      sized(section, 800);

      rerender(<ChatSection rows={rows} chat={[...chat, ...more(1)]} open onToggle={vi.fn()} />);

      expect(section.scrollTop).toBe(1000);
      expect(screen.queryByRole("button", { name: /new/ })).toBeNull();
    });

    it('Reading back: stays where you are and shows "↓ 3 new"; choosing it shows the newest line', () => {
      const { rerender } = render(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} />);
      const section = screen.getByRole("region", { name: "Office chat" });
      sized(section, 100);

      rerender(<ChatSection rows={rows} chat={[...chat, ...more(3)]} open onToggle={vi.fn()} />);

      expect(section.scrollTop).toBe(100);
      fireEvent.click(screen.getByRole("button", { name: "↓ 3 new" }));
      expect(section.scrollTop).toBe(1000);
      expect(screen.queryByRole("button", { name: /new/ })).toBeNull();
    });

    it("Reading back before the page has reported the scroll still counts new lines, not follows them", () => {
      // Browsers deliver "scroll" events with the next painted frame. On a busy or hidden page that frame can come
      // after the next lines, so the chat has to look at where the reader really is, not at the last event.
      const { rerender } = render(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} />);
      const section = screen.getByRole("region", { name: "Office chat" });
      sized(section, 800);
      section.scrollTop = 0; // the reader scrolled up; no scroll event has arrived yet

      rerender(<ChatSection rows={rows} chat={[...chat, ...more(2)]} open onToggle={vi.fn()} />);

      expect(section.scrollTop).toBe(0);
      expect(screen.getByRole("button", { name: "↓ 2 new" })).toBeTruthy();
    });

    it("Scrolling back to the bottom clears the count", () => {
      const { rerender } = render(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} />);
      const section = screen.getByRole("region", { name: "Office chat" });
      sized(section, 100);
      rerender(<ChatSection rows={rows} chat={[...chat, ...more(2)]} open onToggle={vi.fn()} />);
      expect(screen.getByRole("button", { name: "↓ 2 new" })).toBeTruthy();

      sized(section, 800);

      expect(screen.queryByRole("button", { name: /new/ })).toBeNull();
    });
  });
});
