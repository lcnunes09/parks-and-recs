import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ThreadBoard } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import { CEO_LOOK } from "../office-model/index.ts";
import { named } from "../test-support/rows.ts";
import { BoardTab } from "./BoardTab.tsx";
import { NoRoleRow, WaitingRow } from "./QueueRows.tsx";
import { TeammatesCount, TeammatesView } from "./TeammatesView.tsx";

const NOW = Date.UTC(2026, 11, 8, 17, 30);
const MIN = 60_000;
const noop = () => undefined;

const leo = named("builder", "Leo", "Builder", {
  state: "thinking",
  project: "parks-and-recs",
  model: "claude-sonnet-5-5",
});
const iris = named("spec-writer", "Iris", "Spec writer", { state: "idle" });
const sam = named("generalist", "Sam", "Generalist", { state: "idle" });
const nova = {
  ...named("extra:nova", "Nova", "Extra teammate", { state: "thinking", project: "lakeshore" }),
  extra: { name: "Nova", desk: [], look: {}, skill: "builder" },
};
const rows = [iris, leo, sam, nova];
const empty: ThreadBoard = { lone: [], waiting: [] };
const inLine: ThreadBoard = {
  lone: [],
  waiting: [{ sessionId: "w", project: "lakeshore", skill: "builder", since: NOW - 14 * MIN }],
};

describe("the Teammates view (seat-threads-by-role)", () => {
  it("counts the teammates, the extras and the threads in line", () => {
    render(<TeammatesCount rows={rows} threads={inLine} />);
    expect(screen.getByText("4 teammates · 1 extra · 1 waiting in line")).toBeDefined();
  });

  it("has a You row first that opens your own card", () => {
    const onOpenYou = vi.fn();
    render(
      <TeammatesView
        rows={rows}
        now={NOW}
        onSelect={noop}
        threads={empty}
        onOpenYou={onOpenYou}
        ceoLook={CEO_LOOK}
      />,
    );
    const heads = within(screen.getByRole("table")).getAllByRole("rowheader");
    expect(heads[0]?.textContent).toContain("You");
    expect(heads[0]?.textContent).toContain("CEO");
    fireEvent.click(within(heads[0] as HTMLElement).getByRole("button", { name: /^You/ }));
    expect(onOpenYou).toHaveBeenCalledOnce();
  });

  it("shows no You row where nothing can open your card", () => {
    render(<TeammatesView rows={rows} now={NOW} onSelect={noop} threads={empty} />);
    expect(screen.queryByRole("button", { name: /^You/ })).toBeNull();
  });

  it("lists everyone, with those who are free last", () => {
    render(<TeammatesView rows={rows} now={NOW} onSelect={noop} threads={empty} />);
    const names = within(screen.getByRole("table"))
      .getAllByRole("rowheader")
      .map((h) => h.textContent);
    expect(names.at(-1)).toContain("Sam");
    expect(names.at(-2)).toContain("Iris");
    expect(names[0]).toContain("Leo");
  });

  it("shows the thread each is on with its project, their model and their work tokens", () => {
    const withWork = {
      ...leo,
      work: {
        today: 700_000,
        week: 1_000_000,
        models: [],
        parts: { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 },
      },
    };
    render(<TeammatesView rows={[withWork, iris]} now={NOW} onSelect={noop} threads={empty} />);
    const row = screen.getByRole("rowheader", { name: /Leo/ }).closest("tr") as HTMLElement;
    expect(within(row).getByText("parks-and-recs")).toBeDefined();
    expect(within(row).getByText(/Sonnet 5\.5|claude-sonnet-5-5/)).toBeDefined();
    expect(within(row).getByText("700k")).toBeDefined();
  });

  it("shows the thread's title without its role tag, since the role is already beside the name", () => {
    const titled = { ...leo, sessionName: "Builder: Fix the export button" };
    render(<TeammatesView rows={[titled]} now={NOW} onSelect={noop} threads={empty} />);
    expect(screen.getByText(/Thinking · Fix the export button/)).toBeDefined();
    expect(screen.queryByText(/Builder: Fix/)).toBeNull();
  });

  it("heads the tokens column 'Work tokens' and right-aligns its numbers", () => {
    render(<TeammatesView rows={[leo]} now={NOW} onSelect={noop} threads={empty} />);
    const head = screen.getByRole("columnheader", { name: "Work tokens" });
    expect(head.className).toContain("num");
    expect(document.querySelector("table.teammates td.num")).not.toBeNull();
  });

  it("marks a hired extra with its role", () => {
    render(<TeammatesView rows={rows} now={NOW} onSelect={noop} threads={empty} />);
    expect(screen.getByText("Builder, extra")).toBeDefined();
  });

  it("opens a teammate's card on a tap", () => {
    const onSelect = vi.fn();
    render(<TeammatesView rows={rows} now={NOW} onSelect={onSelect} threads={empty} />);
    fireEvent.click(screen.getByRole("button", { name: "Leo" }));
    expect(onSelect).toHaveBeenCalledWith("builder");
  });

  it("shows the thread with no role as held on Sam", () => {
    const threads: ThreadBoard = {
      lone: [
        {
          project: "lakeshore",
          sessionId: "n",
          teammate: "generalist",
          working: true,
          since: 0,
          roleMissing: true,
        },
      ],
      waiting: [],
    };
    render(<TeammatesView rows={rows} now={NOW} onSelect={noop} threads={threads} />);
    const row = screen.getByRole("rowheader", { name: /Sam/ }).closest("tr") as HTMLElement;
    expect(within(row).getByText("No role yet · held here")).toBeDefined();
    // The same thread also has its own row under the table, where a role can be chosen once windows can send it.
    expect(screen.getByRole("list", { name: "Threads waiting in line" }).textContent).toContain(
      "No role yet",
    );
  });

  it("lists the threads in line under the table", () => {
    render(<TeammatesView rows={rows} now={NOW} onSelect={noop} threads={inLine} />);
    expect(screen.getByText("Waiting 14 min for a Builder · first in line")).toBeDefined();
  });
});

describe("the rows for threads in line and with no role", () => {
  it("says how long a thread has waited and for whom", () => {
    render(
      <WaitingRow
        thread={{ sessionId: "w", project: "lakeshore", skill: "builder", since: NOW - 3 * MIN }}
        position={2}
        now={NOW}
        rows={rows}
      />,
    );
    expect(screen.getByText("Waiting 3 min for a Builder · 2nd in line")).toBeDefined();
    expect(screen.getByText("lakeshore")).toBeDefined();
  });

  it("offers the role choice only where the window can send it", () => {
    const thread = {
      project: "p",
      sessionId: "n",
      teammate: "generalist",
      working: true,
      since: 0,
      roleMissing: true as const,
    };
    const { rerender } = render(<NoRoleRow thread={thread} />);
    expect(screen.getByText("No role yet")).toBeDefined();
    expect(screen.queryByLabelText("Choose a role")).toBeNull();

    const choose = vi.fn();
    rerender(<NoRoleRow thread={thread} onChooseRole={choose} />);
    fireEvent.change(screen.getByLabelText("Choose a role"), { target: { value: "builder" } });
    expect(choose).toHaveBeenCalledWith("n", "builder");
  });

  it("offers the closed list of roles by name and sends the role as the office keeps it", () => {
    const thread = { project: "p", sessionId: "n", teammate: "generalist", working: true, since: 0 };
    const choose = vi.fn();
    render(<NoRoleRow thread={thread} onChooseRole={choose} />);
    const options = [...screen.getByLabelText("Choose a role").querySelectorAll("option")].map(
      (o) => o.textContent,
    );
    expect(options).toEqual([
      "Choose a role…",
      "Spec writer",
      "UX designer",
      "Builder",
      "Quick fix",
      "Reviewer",
      "QA tester",
      "Release keeper",
      "Generalist",
    ]);
    fireEvent.change(screen.getByLabelText("Choose a role"), { target: { value: "spec writer" } });
    expect(choose).toHaveBeenCalledWith("n", "spec writer");
  });
});

describe("choosing a role from the Teammates view", () => {
  it("lets you choose a role for a thread with no role yet, once the window can send it", () => {
    const choose = vi.fn();
    const lone: ThreadBoard = {
      lone: [
        { project: "p", sessionId: "n", teammate: "generalist", working: true, since: 0, roleMissing: true },
      ],
      waiting: [],
    };
    render(<BoardTab rows={rows} now={NOW} onSelect={noop} threads={lone} onChooseRole={choose} />);
    fireEvent.click(screen.getByRole("button", { name: "Teammates", pressed: false }));
    fireEvent.change(screen.getByLabelText("Choose a role"), { target: { value: "reviewer" } });
    expect(choose).toHaveBeenCalledWith("n", "reviewer");
  });
});

describe("the Board switch", () => {
  it("shows Threads (today's Board) first and switches to Teammates without a new tab", () => {
    render(<BoardTab rows={rows} now={NOW} onSelect={noop} threads={inLine} />);
    expect(screen.getByRole("button", { name: "Threads", pressed: true })).toBeDefined();
    expect(screen.queryByText(/teammates ·/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Teammates", pressed: false }));
    expect(screen.getByText("4 teammates · 1 extra · 1 waiting in line")).toBeDefined();
    expect(screen.getByRole("button", { name: "Teammates", pressed: true })).toBeDefined();
  });
});
