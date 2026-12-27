import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

  describe("an extra teammate who has left", () => {
    const extraLine: ChatLine = {
      at: AT,
      from: "extra:ada",
      text: "Started Build in Fix archive and board layout",
      kind: "work",
      project: "parks-and-recs",
      skill: "builder",
    };

    it("shows their personal name, a portrait and 'Extra Builder', never the raw id", () => {
      const { container } = render(<ChatSection rows={rows} chat={[extraLine]} open onToggle={vi.fn()} />);

      const item = screen.getByRole("listitem");
      expect(item.querySelector("b")?.textContent).toBe("Ada");
      expect(item.textContent).toContain("Extra Builder");
      expect(item.textContent).not.toContain("extra:");
      expect(container.querySelector("li svg.avatar")).not.toBeNull();
    });

    it("says the same name in the folded preview", () => {
      render(<ChatSection rows={rows} chat={[extraLine]} open={false} onToggle={vi.fn()} />);
      expect(screen.getByText(/^Ada: /)).toBeDefined();
    });
  });

  describe("a compact entry (compact-chat-entries)", () => {
    const cloudLine: ChatLine = {
      at: AT,
      from: "builder",
      text: "Started",
      kind: "work",
      project: "parks-and-recs",
      cloud: true,
    };

    function follows(first: Element | null | undefined, second: Element | null | undefined): boolean {
      if (!first || !second) return false;
      return Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
    }

    it("puts the name, cloud icon, words, project tag and time in that order, in one flow", () => {
      render(<ChatSection rows={rows} chat={[cloudLine]} open onToggle={vi.fn()} />);

      const item = screen.getByRole("listitem");
      const name = item.querySelector("b");
      const icon = within(item).getByRole("img", { name: "In the cloud" });
      const words = item.querySelector(".work");
      const tag = item.querySelector(".chat-project");
      const time = item.querySelector("time");
      expect(name?.textContent).toBe("Leo");
      expect(follows(name, icon)).toBe(true);
      expect(follows(icon, words)).toBe(true);
      expect(follows(words, tag)).toBe(true);
      expect(follows(tag, time)).toBe(true);
      // One flow: the name, the words, the tag and the time share one block, not separate header and body rows.
      expect(name?.parentElement).toBe(time?.parentElement);
    });

    it("keeps the project as one small tag, never a big chip", () => {
      render(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} />);

      const item = screen.getAllByRole("listitem")[0];
      expect(item?.querySelectorAll(".chat-project")).toHaveLength(1);
      expect(item?.querySelector(".chat-project")?.textContent).toBe("parks");
      expect(item?.querySelector(".project")).toBeNull();
    });

    it("gives the project tag its full name for hover and screen readers, in case it is cut", () => {
      render(<ChatSection rows={rows} chat={[cloudLine]} open onToggle={vi.fn()} />);

      const tag = screen.getByRole("listitem").querySelector(".chat-project");
      expect(tag?.getAttribute("title")).toBe("parks-and-recs");
      expect(tag?.getAttribute("aria-label")).toBe("parks-and-recs");
    });

    it('marks cloud work with an icon named "In the cloud", and nothing else says it in words', () => {
      const { cloud: _cloud, ...rest } = cloudLine;
      const localLine: ChatLine = rest;
      render(<ChatSection rows={rows} chat={[cloudLine, localLine]} open onToggle={vi.fn()} />);

      const [cloud, local] = screen.getAllByRole("listitem");
      const icon = within(cloud as HTMLElement).getByRole("img", { name: "In the cloud" });
      expect(icon.closest("[title]")?.getAttribute("title")).toBe("In the cloud");
      expect(cloud?.textContent).not.toContain("in the cloud");
      expect(within(local as HTMLElement).queryByRole("img", { name: "In the cloud" })).toBeNull();
    });

    it("shows the time on every entry, café talk included, and no project tag on café talk", () => {
      render(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} />);

      const [work, social] = screen.getAllByRole("listitem");
      expect(work?.querySelector("time")?.textContent).toMatch(/\d/);
      expect(social?.querySelector("time")?.textContent).toMatch(/\d/);
      expect(social?.querySelector(".chat-project")).toBeNull();
      expect(social?.querySelector(".bubble")?.textContent).toBe("This coffee is doing its job.");
    });

    it("shows the project tag on a work line that names its thread, after the words", () => {
      const withThread: ChatLine = {
        ...cloudLine,
        text: "Started Build in Role seating",
        thread: { key: "builder:Role seating", title: "Role seating" },
      };
      render(<ChatSection rows={rows} chat={[withThread]} open onToggle={vi.fn()} />);

      const item = screen.getByRole("listitem");
      expect(item.querySelector(".chat-project")?.textContent).toBe("parks-and-recs");
      expect(follows(item.querySelector(".thread-tag"), item.querySelector(".chat-project"))).toBe(true);
    });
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

  it("A line written on this computer shows a local mark, and no fun tokens mark", () => {
    const local: ChatLine = { at: AT, from: "qa", text: "Tea?", kind: "social", local: true };
    render(<ChatSection rows={rows} chat={[local]} open onToggle={vi.fn()} />);
    const item = screen.getByText("Tea?").closest("li");
    expect(item?.querySelector(".local-mark")?.textContent).toBe("local");
    expect(item?.textContent).not.toContain("fun tokens");
  });

  it("A log of office life: a life line shows under Social as a quiet log line, never as speech", () => {
    const went: ChatLine = { at: AT, from: "qa", text: "Priya went to the café", kind: "life" };
    render(<ChatSection rows={rows} chat={[...chat, went]} open onToggle={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Social" }));
    const line = screen.getByText("Priya went to the café");
    expect(line.className).toBe("life");
    expect(line.closest("li")?.textContent).not.toContain("fun tokens");
    // A log line has no face and no name before it: the words already say who.
    const item = line.closest("li");
    expect(item?.querySelector(".avatar")).toBeNull();
    expect(item?.querySelector("b")).toBeNull();
    expect(item?.querySelector("small")?.textContent).toMatch(/\d/);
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

  describe("a line names its thread (slim-chat-lines)", () => {
    const thread = { key: "builder:Builder: Role seating", title: "Role seating" };
    const local: ChatLine = {
      at: AT,
      from: "builder",
      text: "Started Build in Role seating",
      kind: "work",
      project: "parks",
      thread,
    };
    const started: ChatLine = {
      ...local,
      thread: { ...thread, address: "cse_01ABCDEFGHJKMNPQRSTVWXYZ11" },
      cloud: true,
    };

    it("ends the sentence with the title as the only link, with the project's dot", () => {
      render(<ChatSection rows={rows} chat={[started]} open onToggle={vi.fn()} />);

      const item = screen.getByRole("listitem");
      const link = within(item).getByRole("link", { name: /Role seating/ });
      expect(link.getAttribute("href")).toBe("https://claude.ai/code/session_01ABCDEFGHJKMNPQRSTVWXYZ11");
      expect(within(item).getAllByRole("link")).toHaveLength(1);
      expect(link.querySelector(".chat-project-dot")).not.toBeNull();
      expect(link.getAttribute("title")).toContain("parks");
      // The arrow tells you it leaves the office; it is decoration, so a screen reader skips it.
      const arrow = link.querySelector(".thread-arrow");
      expect(arrow?.textContent).toBe("↗");
      expect(arrow?.getAttribute("aria-hidden")).toBe("true");
      expect(item.textContent).toContain("Started Build in");
    });

    it("shows the title as plain text, with the same dot, when the office has no address", () => {
      render(<ChatSection rows={rows} chat={[local]} open onToggle={vi.fn()} />);

      const item = screen.getByRole("listitem");
      expect(within(item).queryByRole("link")).toBeNull();
      expect(item.textContent).toContain("Role seating");
      expect(item.querySelector(".thread-tag .chat-project-dot")).not.toBeNull();
      // Plain text must not look like a link: no arrow, and a "plain" mark the style uses to drop the link colour.
      expect(item.querySelector(".thread-arrow")).toBeNull();
      expect(item.querySelector(".thread-tag")?.className).toContain("plain");
    });

    it("draws an orange bar while its thread still waits on you, and drops it once answered", () => {
      const stop: ChatLine = { ...local, text: "Needs you", stop: true };
      const waiting = [
        named("builder", "Leo", "Builder", { state: "blocked" }),
        rows[1] as (typeof rows)[number],
      ];
      const { rerender } = render(<ChatSection rows={waiting} chat={[stop]} open onToggle={vi.fn()} />);
      expect(screen.getByRole("listitem").className).toContain("needs");

      rerender(<ChatSection rows={rows} chat={[stop]} open onToggle={vi.fn()} />);
      expect(screen.getByRole("listitem").className).not.toContain("needs");
      expect(screen.getByRole("listitem").textContent).toContain("Needs you");
    });

    it("only the newest stop of a thread carries the bar", () => {
      const stop: ChatLine = { ...local, text: "Needs you", stop: true };
      const waiting = [
        named("builder", "Leo", "Builder", { state: "blocked" }),
        rows[1] as (typeof rows)[number],
      ];
      render(<ChatSection rows={waiting} chat={[stop, { ...stop, at: AT + 1 }]} open onToggle={vi.fn()} />);

      const items = screen.getAllByRole("listitem");
      expect(items[0]?.className).not.toContain("needs");
      expect(items[1]?.className).toContain("needs");
    });

    it("has no buttons on a line: you act in the panel", () => {
      render(<ChatSection rows={rows} chat={[started]} open onToggle={vi.fn()} />);

      expect(within(screen.getByRole("listitem")).queryByRole("button")).toBeNull();
    });
  });

  describe("follows the panel's project filter", () => {
    const mine: ChatLine = { at: AT, from: "builder", text: "Started in A", kind: "work", project: "parks" };
    const other: ChatLine = { ...mine, text: "Started in B", project: "lakeshore" };
    const cafe: ChatLine = { at: AT, from: "qa", text: "Coffee?", kind: "social" };

    it("hides a project the panel hides, and keeps lines that belong to no project", () => {
      const { rerender } = render(
        <ChatSection rows={rows} chat={[mine, other, cafe]} open onToggle={vi.fn()} projects={["parks"]} />,
      );
      expect(screen.queryByText(/Started in B/)).toBeNull();
      expect(screen.getByText(/Started in A/)).toBeTruthy();
      expect(screen.getByText("Coffee?")).toBeTruthy();

      rerender(<ChatSection rows={rows} chat={[mine, other, cafe]} open onToggle={vi.fn()} projects={[]} />);
      expect(screen.getByText(/Started in B/)).toBeTruthy();
    });
  });

  describe("the note beside the filters", () => {
    it("says what the Threads panel's project filter says, in the panel's own words", () => {
      const { rerender } = render(<ChatSection rows={rows} chat={[]} open onToggle={vi.fn()} />);
      expect(screen.getByText("All projects")).toBeTruthy();

      rerender(<ChatSection rows={rows} chat={[]} open onToggle={vi.fn()} projectWords="2 projects" />);
      expect(screen.getByText("2 projects")).toBeTruthy();
      expect(screen.queryByText(/Chosen projects/)).toBeNull();
    });
  });

  describe("the look the drawing gives each kind of line", () => {
    it("a café line is a soft bubble; a work line is plain text", () => {
      const work: ChatLine = { at: AT, from: "builder", text: "Started Build", kind: "work" };
      const social: ChatLine = { at: AT, from: "qa", text: "Coffee?", kind: "social" };
      render(<ChatSection rows={rows} chat={[work, social]} open onToggle={vi.fn()} />);

      const [w, s] = screen.getAllByRole("listitem");
      expect(w?.className).toContain("work");
      expect(s?.className).toContain("social");
    });
  });

  describe("Chat takes turns with Free: always one row when folded", () => {
    it("is a heading button that says the log is open, and folds on press", () => {
      const onToggle = vi.fn();
      render(<ChatSection rows={rows} chat={chat} open onToggle={onToggle} />);
      const heading = screen.getByRole("heading", { name: "Chat" });
      const button = within(heading).getByRole("button");
      expect(button.getAttribute("aria-expanded")).toBe("true");
      fireEvent.click(button);
      expect(onToggle).toHaveBeenCalledOnce();
    });

    it("folded, is one row with the newest line, and no log", () => {
      render(<ChatSection rows={rows} chat={chat} open={false} onToggle={vi.fn()} />);
      const bar = screen.getByRole("button", { name: /^Chat/ });
      expect(bar.getAttribute("aria-expanded")).toBe("false");
      expect(bar.textContent).toContain("Priya: This coffee is doing its job.");
      expect(screen.queryAllByRole("listitem")).toHaveLength(0);
      expect(screen.queryByRole("button", { name: "Work" })).toBeNull();
    });

    it("folded, says so when nothing was said yet", () => {
      render(<ChatSection rows={rows} chat={[]} open={false} onToggle={vi.fn()} />);
      expect(screen.getByRole("button", { name: /^Chat/ }).textContent).toContain("Nothing said yet");
    });

    it("pressing the folded row asks to open it", () => {
      const onToggle = vi.fn();
      render(<ChatSection rows={rows} chat={chat} open={false} onToggle={onToggle} />);
      fireEvent.click(screen.getByRole("button", { name: /^Chat/ }));
      expect(onToggle).toHaveBeenCalledOnce();
    });
  });

  describe("the folded header counts new lines", () => {
    it("counts lines that arrive while folded, and clears when opened", () => {
      const line = (n: number): ChatLine => ({
        at: AT + n,
        from: "builder",
        text: `L${String(n)}`,
        kind: "work",
      });
      const { rerender } = render(
        <ChatSection rows={rows} chat={[line(0)]} open={false} onToggle={vi.fn()} />,
      );
      expect(screen.queryByLabelText("3 new")).toBeNull();

      rerender(
        <ChatSection
          rows={rows}
          chat={[line(0), line(1), line(2), line(3)]}
          open={false}
          onToggle={vi.fn()}
        />,
      );
      expect(screen.getByLabelText("3 new").textContent).toBe("3 new");

      rerender(
        <ChatSection rows={rows} chat={[line(0), line(1), line(2), line(3)]} open onToggle={vi.fn()} />,
      );
      expect(screen.queryByLabelText("3 new")).toBeNull();
    });
  });

  it("says so when nothing was said yet", () => {
    render(<ChatSection rows={rows} chat={[]} open onToggle={vi.fn()} />);
    expect(screen.getByText("Nothing said yet.")).toBeTruthy();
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

    describe("when the section is squeezed (a thread starts waiting and the Threads panel grows)", () => {
      const watchers: (() => void)[] = [];
      const resized = () => {
        for (const callback of watchers) callback();
      };
      beforeEach(() => {
        vi.stubGlobal(
          "ResizeObserver",
          class {
            constructor(callback: () => void) {
              watchers.push(callback);
            }
            observe(): void {}
            disconnect(): void {}
          },
        );
      });
      afterEach(() => {
        vi.unstubAllGlobals();
        watchers.length = 0;
      });

      it("keeps following: still at the bottom after the squeeze, so the newest lines stay in view", () => {
        render(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} />);
        const section = screen.getByRole("region", { name: "Office chat" });
        sized(section, 800); // at the bottom: 800 + 200 = 1000

        Object.defineProperty(section, "clientHeight", { configurable: true, value: 120 });
        resized();

        expect(section.scrollTop).toBe(1000);
      });

      it("a line that arrives right after the squeeze is followed, not counted as unread", () => {
        const { rerender } = render(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} />);
        const section = screen.getByRole("region", { name: "Office chat" });
        sized(section, 800);
        // The squeeze comes first (no scroll event: the reader did not move), then the new line.
        Object.defineProperty(section, "clientHeight", { configurable: true, value: 120 });

        rerender(<ChatSection rows={rows} chat={[...chat, ...more(1)]} open onToggle={vi.fn()} />);

        expect(section.scrollTop).toBe(1000);
        expect(screen.queryByRole("button", { name: /new/ })).toBeNull();
      });

      it("a scroll event the squeeze causes, with no movement, does not end following", () => {
        render(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} />);
        const section = screen.getByRole("region", { name: "Office chat" });
        sized(section, 800);

        Object.defineProperty(section, "clientHeight", { configurable: true, value: 120 });
        fireEvent.scroll(section); // the browser reports a scroll, but the reader did not move
        resized();

        expect(section.scrollTop).toBe(1000);
      });

      it("leaves a reader who scrolled back where they are", () => {
        render(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} />);
        const section = screen.getByRole("region", { name: "Office chat" });
        sized(section, 100);

        Object.defineProperty(section, "clientHeight", { configurable: true, value: 120 });
        resized();

        expect(section.scrollTop).toBe(100);
      });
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

describe("ChatSection: the paused line (local-free-time-choices)", () => {
  const WORDS = "Agents are chatting less this hour. Chat is paused until the next hour.";

  it("closes the list with one quiet status line while the hour's lines are used up", () => {
    render(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} paused />);
    const line = screen.getByText(WORDS);
    expect(line.closest("[aria-live='polite']")).not.toBeNull();
    expect(line.closest("ol")).toBeNull(); // it is a status, not one more entry
    const region = screen.getByTestId("chat-paused");
    expect(region.getAttribute("aria-live")).toBe("polite");
    expect(
      region.compareDocumentPosition(screen.getByRole("list")) & Node.DOCUMENT_POSITION_PRECEDING,
    ).toBeTruthy();
  });

  it("is not there when chat is not paused, and the region stays so a screen reader hears it appear", () => {
    const { rerender } = render(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} />);
    expect(screen.queryByText(WORDS)).toBeNull();
    expect(screen.getByTestId("chat-paused").textContent).toBe("");
    rerender(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} paused />);
    expect(screen.getByTestId("chat-paused").textContent).toBe(WORDS);
    rerender(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} />);
    expect(screen.queryByText(WORDS)).toBeNull();
  });

  it("is about agents chatting, so the Work filter does not show it", () => {
    render(<ChatSection rows={rows} chat={chat} open onToggle={vi.fn()} paused />);
    fireEvent.click(screen.getByRole("button", { name: "Work" }));
    expect(screen.queryByText(WORDS)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Social" }));
    expect(screen.getByText(WORDS)).toBeTruthy();
  });

  it("shows even when nothing else was said yet", () => {
    render(<ChatSection rows={rows} chat={[]} open onToggle={vi.fn()} paused />);
    expect(screen.getByText(WORDS)).toBeTruthy();
  });
});
