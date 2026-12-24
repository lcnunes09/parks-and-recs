import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { row } from "../test-support/rows.ts";
import { AgentCard } from "./AgentCard.tsx";
import { BoardTab } from "./BoardTab.tsx";
import { ControlTowerTab } from "./ControlTowerTab.tsx";
import { ProjectsTab } from "./ProjectsTab.tsx";
import { Tabs } from "./Tabs.tsx";

const NOW = Date.UTC(2026, 11, 4, 17, 30);
const MIN = 60_000;

function TabsHarness() {
  const [selected, setSelected] = useState("team");
  return (
    <Tabs
      selected={selected}
      onSelect={setSelected}
      tabs={[
        { id: "team", label: "Team", panel: <p>team panel</p> },
        { id: "projects", label: "Projects", panel: <p>projects panel</p> },
        { id: "board", label: "Board", panel: <p>board panel</p> },
      ]}
    />
  );
}

describe("Tabs", () => {
  it("shows a small count on a tab, named in words for a screen reader, and none at zero", () => {
    const { rerender } = render(
      <Tabs
        selected="tower"
        onSelect={() => undefined}
        tabs={[{ id: "tower", label: "Tower", panel: <p>x</p>, count: { value: 3, label: "not connected" } }]}
      />,
    );
    const tab = screen.getByRole("tab", { name: /Tower/ });
    const badge = within(tab).getByLabelText("3 not connected");
    expect(badge.textContent).toBe("3");
    expect(badge.className).toContain("tab-count");
    rerender(
      <Tabs
        selected="tower"
        onSelect={() => undefined}
        tabs={[{ id: "tower", label: "Tower", panel: <p>x</p>, count: { value: 0, label: "not connected" } }]}
      />,
    );
    expect(document.querySelector(".tab-count")).toBeNull();
  });

  it("shows only the chosen panel and switches on click", () => {
    render(<TabsHarness />);
    expect(screen.getByRole("tabpanel").textContent).toBe("team panel");

    fireEvent.click(screen.getByRole("tab", { name: "Board" }));

    expect(screen.getByRole("tabpanel").textContent).toBe("board panel");
    expect(screen.getByRole("tab", { name: "Board" }).getAttribute("aria-selected")).toBe("true");
  });

  it("moves between tabs with the arrow keys, wrapping round, and ignores other keys", () => {
    render(<TabsHarness />);
    const list = screen.getByRole("tablist");

    fireEvent.keyDown(list, { key: "ArrowLeft" });
    expect(screen.getByRole("tabpanel").textContent).toBe("board panel");
    expect(document.activeElement?.textContent).toBe("Board");

    fireEvent.keyDown(list, { key: "ArrowRight" });
    fireEvent.keyDown(list, { key: "Enter" });
    expect(screen.getByRole("tabpanel").textContent).toBe("team panel");
  });

  it("shows no panel for a view that is drawn elsewhere, such as the 3D room behind the tabs", () => {
    render(
      <Tabs
        selected="office"
        onSelect={() => undefined}
        tabs={[
          { id: "office", label: "Office", panel: null },
          { id: "board", label: "Board", panel: <p>board</p> },
        ]}
      />,
    );

    expect(screen.getByRole("tab", { name: "Office" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByRole("tabpanel")).toBeNull();
  });

  it("falls back to the first tab when asked for one that does not exist", () => {
    render(
      <Tabs selected="nope" onSelect={() => undefined} tabs={[{ id: "a", label: "A", panel: <p>a</p> }]} />,
    );

    expect(screen.getByRole("tabpanel").textContent).toBe("a");
  });
});

describe("ProjectsTab", () => {
  it("lists who is in each project and how many asks wait there", () => {
    const rows = [
      row("builder", "Builder", { state: "calling_tool", tool: "Edit", project: "website" }),
      row("reviewer", "Reviewer", { state: "blocked", project: "parks-and-recs" }),
      row("qa", "QA tester", { state: "idle", project: "docs" }),
    ];

    render(<ProjectsTab rows={rows} />);

    expect(screen.getByRole("heading", { level: 2, name: "Projects" })).toBeDefined();
    const items = screen.getAllByRole("heading", { level: 3 }).map((h) => h.closest("li"));
    expect(items[0]?.style.borderTopColor).not.toBe("");
    expect(items.map((li) => li?.textContent)).toEqual([
      "parks-and-recsReviewer is waiting for your OKReviewerNeeds your OK",
      "websiteBuilderEditing a file",
      "docsNobody working here right now",
    ]);
  });

  it("names who waits, in words, for one and for several (spec: polish-office-ux)", () => {
    const rows = [
      row("reviewer", "Reviewer", { state: "blocked", project: "parks-and-recs" }),
      row("builder", "Builder", { state: "blocked", project: "parks-and-recs" }),
    ];
    render(<ProjectsTab rows={rows} />);
    expect(screen.getByText("Reviewer and Builder are waiting for your OK")).toBeDefined();
  });

  it("shows when work last happened on a project someone is in too", () => {
    const rows = [row("builder", "Builder", { state: "calling_tool", tool: "Edit", project: "website" })];
    render(<ProjectsTab rows={rows} heard={[{ name: "website", lastNoteAt: NOW - 3 * MIN }]} now={NOW} />);
    expect(screen.getByText("Last work 3 min ago")).toBeDefined();
  });

  it("Projects remembers: a project nobody is in right now shows 'Last work 2 h ago'", () => {
    const heard = [{ name: "parks-and-recs", lastNoteAt: NOW - 2 * 60 * MIN }];

    render(<ProjectsTab rows={[row("builder", "Builder", { state: "idle" })]} heard={heard} now={NOW} />);

    const card = screen.getByRole("heading", { level: 3, name: "parks-and-recs" }).closest("li");
    expect(card?.textContent).toContain("Last work 2 h ago");
    expect(card?.textContent).toContain("Nobody working here right now");
  });

  it("explains where projects come from before there are any", () => {
    render(<ProjectsTab rows={[row("builder", "Builder", { state: "idle" })]} />);

    expect(screen.getByText(/No projects yet/)).toBeDefined();
  });
});

describe("BoardTab", () => {
  it("has one row per agent with status, doing now, project and time, most urgent first", () => {
    const onSelect = vi.fn();
    const rows = [
      row("builder", "Builder", {
        state: "calling_tool",
        tool: "Bash",
        project: "website",
        since: NOW - 2 * MIN,
      }),
      row("qa", "QA tester", { state: "idle" }),
      row("reviewer", "Reviewer", { state: "blocked", project: "parks-and-recs", since: NOW - 5 * MIN }),
    ];

    render(<BoardTab rows={rows} now={NOW} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole("button", { name: "QA tester" }));

    const body = screen.getAllByRole("rowgroup")[1];
    if (!body) throw new Error("no table body");
    expect(
      within(body)
        .getAllByRole("row")
        .map((r) => r.textContent),
    ).toEqual([
      "Reviewer Waiting for youNeeds your OKparks-and-recsfor 5 min—",
      "Builder WorkingRunning a commandwebsitefor 2 min—",
      "QA tester Free———",
    ]);
    expect(onSelect).toHaveBeenCalledWith("qa");
    expect(screen.getByRole("heading", { level: 2, name: "Board" })).toBeDefined();
    expect(within(body).getAllByRole("row")[0]?.querySelector(".avatar")).not.toBeNull();
  });
});

describe("ControlTowerTab", () => {
  it("Overview and Quiet agent: one row per agent with six facts; clicking a name opens its card", () => {
    const onSelect = vi.fn();
    const qa = row("qa", "QA tester", { state: "idle", lastHeardAt: NOW - 2 * 60 * MIN });
    const rows = [
      {
        ...row("builder", "Builder", {
          state: "idle",
          lastHeardAt: NOW - MIN,
          permissionMode: "acceptEdits",
        }),
        member: {
          ...row("builder", "Builder", { state: "idle" }).member,
          harness: {
            runsOn: "computer",
            definition: "builder.md",
            tools: ["Read", "Bash"],
            signOff: ["merge-to-main"],
          },
        },
      } as const,
      qa,
    ];

    render(<ControlTowerTab rows={rows} now={NOW} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole("button", { name: "QA tester" }));

    expect(screen.getByRole("heading", { level: 2, name: "Control tower" })).toBeDefined();
    const body = screen.getAllByRole("rowgroup")[1];
    if (!body) throw new Error("no table body");
    expect(
      within(body)
        .getAllByRole("row")
        .map((r) => [...r.querySelectorAll("td")].map((td) => td.textContent)),
    ).toEqual([
      [
        "Your computer",
        "Default (set in Claude Code)",
        "Accept edits",
        "2 toolsRead, Bash",
        "Merge to main",
        "1 min ago",
      ],
      ["Your computer", "Unknown", "Unknown", "Unknown", "Unknown", "Quiet, last heard 2 h ago"],
    ]);
    expect(onSelect).toHaveBeenCalledWith("qa");
  });
});

describe("AgentCard", () => {
  const builder = {
    ...row("builder", "Builder", {
      state: "calling_tool",
      tool: "Edit",
      project: "website",
      since: NOW - 7 * MIN,
    }),
  };
  const withRoleAndDesk = {
    ...builder,
    member: { ...builder.member, role: "Writes the code", desk: ["mug", "plant"] },
  };

  it("shows name, role, status, doing now, project, how long and desk items", () => {
    render(<AgentCard row={withRoleAndDesk} now={NOW} onClose={() => undefined} />);

    const card = screen.getByRole("dialog", { name: "Builder" });
    for (const text of [
      "Writes the code",
      "Working",
      "Editing a file",
      "website",
      "for 7 min",
      "mug, plant",
    ]) {
      expect(within(card).getByText(text, { exact: false })).toBeDefined();
    }
  });

  it("One agent on two computers: Sam's card lists both sessions with their computers", () => {
    const sam = {
      ...row("generalist", "Generalist", {
        state: "blocked",
        device: "Home-PC",
        places: [
          { device: "Home-PC", state: "blocked" },
          { device: "Laptop", state: "calling_tool" },
        ],
      }),
    };
    render(<AgentCard row={sam} now={NOW} onClose={() => undefined} />);

    const card = screen.getByRole("dialog", { name: "Generalist" });
    expect(within(card).getByText("Home-PC: Waiting for you")).toBeDefined();
    expect(within(card).getByText("Laptop: Working")).toBeDefined();
    expect(within(card).getAllByText("Home-PC").length).toBeGreaterThan(0);
  });

  it('Reading needs: an agent at the café says "At the café" and shows its five need bars', () => {
    const atCafe = {
      id: "qa",
      needs: { energy: 0.6, coffee: 0.3, hunger: 0.7, fun: 0.9, company: 0.5 },
      at: { x: -3.45, z: -6.2 },
      plan: { kind: "spot", spot: "cafe", seat: 0, left: 60, playing: false },
    } as const;
    render(
      <AgentCard
        row={row("qa", "QA tester", { state: "idle" })}
        now={NOW}
        onClose={() => undefined}
        life={atCafe}
      />,
    );

    const card = screen.getByRole("dialog", { name: "QA tester" });
    expect(within(card).getByText("At the café")).toBeDefined();
    expect(within(card).getAllByRole("meter")).toHaveLength(5);
  });

  it("Mood in words: says how the agent feels in one word", () => {
    const tired = {
      id: "qa",
      needs: { energy: 0.1, coffee: 1, hunger: 1, fun: 1, company: 1 },
      at: { x: 0, z: 0 },
      plan: { kind: "desk", rest: 30 },
    } as const;
    const { unmount } = render(
      <AgentCard
        row={row("qa", "QA tester", { state: "idle" })}
        now={NOW}
        onClose={() => undefined}
        life={tired}
      />,
    );
    expect(within(screen.getByRole("dialog")).getByText("Tired")).toBeDefined();
    unmount();

    render(
      <AgentCard row={row("qa", "QA tester", { state: "blocked" })} now={NOW} onClose={() => undefined} />,
    );
    const card = screen.getByRole("dialog");
    expect(within(card).getByText("Feeling")).toBeDefined();
    expect(within(card).getByText("Worried")).toBeDefined();
  });

  it("Card for a helper: How it runs says where, who started it, the definition and when it was last heard", () => {
    const reviewer = row("reviewer", "Reviewer", {
      state: "calling_tool",
      tool: "Read",
      helperOf: "generalist",
      lastHeardAt: NOW - 2 * MIN,
    });
    const withHarness = {
      ...reviewer,
      member: {
        ...reviewer.member,
        harness: { runsOn: "computer", definition: "reviewer.md", tools: ["Read"], signOff: [] },
      },
    } as const;
    render(
      <AgentCard
        row={withHarness}
        now={NOW}
        onClose={() => undefined}
        titleOf={(id) => (id === "generalist" ? "Generalist" : id)}
      />,
    );

    const section = within(screen.getByRole("dialog")).getByRole("region", { name: "How it runs" });
    for (const text of [
      "Your computer",
      "Generalist",
      "reviewer.md and the project's CLAUDE.md",
      "2 min ago",
    ]) {
      expect(within(section).getByText(text)).toBeDefined();
    }
  });

  it("leaves out place and needs when office life is not running", () => {
    render(<AgentCard row={builder} now={NOW} onClose={() => undefined} />);

    expect(screen.queryAllByRole("meter")).toHaveLength(0);
  });

  it("shows the agent's avatar next to the name", () => {
    render(<AgentCard row={builder} now={NOW} onClose={() => undefined} />);

    expect(screen.getByRole("dialog").querySelector(".avatar")).not.toBeNull();
  });

  it("closes with Escape or the close button, and takes focus so keyboards can", () => {
    const onClose = vi.fn();
    render(<AgentCard row={builder} now={NOW} onClose={onClose} />);

    expect(document.activeElement?.getAttribute("aria-label")).toBe("Close teammate card");
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.keyDown(window, { key: "a" });
    fireEvent.click(screen.getByRole("button", { name: "Close teammate card" }));

    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("Two sessions told apart: names the session, where it runs, its topic and how long it has been going", () => {
    const named = row("generalist", "Generalist", {
      state: "thinking",
      project: "parks-and-recs",
      since: NOW - MIN,
      sessionSince: NOW - 20 * MIN,
      sessionName: "Fix login",
      runsIn: "terminal",
      topic: "Fix the login page on Safari",
    });
    render(<AgentCard row={named} now={NOW} onClose={() => undefined} />);

    const card = screen.getByRole("dialog", { name: "Generalist" });
    for (const text of ["Fix login", "In your terminal", "for 20 min"]) {
      expect(within(card).getByText(text)).toBeDefined();
    }
    // The topic is both what it is doing now and its own row.
    expect(within(card).getAllByText("Fix the login page on Safari")).toHaveLength(2);
  });

  it('Which model: says "Started on Opus 5", or "Not reported" when the hooks did not say', () => {
    const { unmount } = render(
      <AgentCard
        row={row("g", "Generalist", { state: "thinking", model: "claude-opus-5" })}
        now={NOW}
        onClose={() => undefined}
      />,
    );
    expect(screen.getByText("Started on Opus 5")).toBeDefined();
    unmount();

    render(
      <AgentCard row={row("g", "Generalist", { state: "thinking" })} now={NOW} onClose={() => undefined} />,
    );
    expect(screen.getByText("Not reported")).toBeDefined();
    expect(screen.queryByText("Runs in")).toBeNull();
    expect(screen.queryByText("Topic")).toBeNull();
  });

  it("does not say 'how long' twice when the session has gone exactly as long as the state", () => {
    const same = row("g", "Generalist", {
      state: "thinking",
      since: NOW - 3 * MIN,
      sessionSince: NOW - 3 * MIN,
    });
    render(<AgentCard row={same} now={NOW} onClose={() => undefined} />);
    expect(screen.queryByText("Session going")).toBeNull();
    expect(screen.getAllByText("for 3 min")).toHaveLength(1);
  });

  it("fills gaps plainly when the office knows little", () => {
    render(<AgentCard row={row("qa", "QA tester", { state: "idle" })} now={NOW} onClose={() => undefined} />);

    const card = screen.getByRole("dialog", { name: "QA tester" });
    expect(within(card).getByText("Nothing yet")).toBeDefined();
    expect(within(card).getAllByText("—")).toHaveLength(2);
  });
});
